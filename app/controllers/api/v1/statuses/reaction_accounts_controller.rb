# frozen_string_literal: true

class Api::V1::Statuses::ReactionAccountsController < Api::V1::Statuses::BaseController
  before_action -> { authorize_if_got_token! :read, :'read:accounts' }
  before_action :require_reactions_enabled!

  def index
    name, domain = Emoji.normalize(params[:id].to_s).split('@', 2)
    emoji = CustomEmoji.find_by(shortcode: name, domain: domain)
    accounts = Account.without_suspended
    accounts = accounts.not_excluded_by_account(current_account) if current_account
    return render_accounts(default_reactions(accounts)) if name == StatusReactionValidator::DEFAULT && domain.nil?

    scope = @status.proper.status_reactions.where(name: name, account_id: accounts.select(:id))
    scope = if params[:merged] == 'true' && domain.nil? && emoji
              matches = StatusReactionEmojiMatches.call(CustomEmoji.where(id: scope.select(:custom_emoji_id))).keys
              combined = scope.where(custom_emoji_id: [emoji.id, *matches])
              StatusReaction.where(id: combined.group(:account_id).select(Arel.sql('MAX(status_reactions.id)')))
            else
              scope.where(custom_emoji: emoji)
            end
    render_accounts(scope)
  end

  private

  def default_reactions(accounts)
    status = @status.proper
    emojis = status.status_reactions.where.not(favourite_id: nil).select(:favourite_id)
    status.favourites.where(account_id: accounts.select(:id)).where.not(id: emojis)
  end

  def render_accounts(scope)
    scope = scope.where(id: ...params[:max_id].to_i) if params[:max_id].present?
    limit = limit_param(DEFAULT_ACCOUNTS_LIMIT)
    rows = scope.order(id: :desc).includes(account: [:account_stat, :user]).limit(limit + 1).to_a
    more = rows.length > limit
    rows = rows.first(limit)
    render json: {
      accounts: ActiveModelSerializers::SerializableResource.new(rows.map(&:account), each_serializer: REST::AccountSerializer, scope: current_user, scope_name: :current_user),
      next_max_id: more ? rows.last.id.to_s : nil,
    }
  end

  def require_reactions_enabled!
    not_found unless Setting.nofan_reactions_enabled
  end
end
