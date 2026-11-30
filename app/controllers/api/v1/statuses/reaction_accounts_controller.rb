# frozen_string_literal: true

class Api::V1::Statuses::ReactionAccountsController < Api::V1::Statuses::BaseController
  before_action -> { authorize_if_got_token! :read, :'read:accounts' }
  before_action :require_reactions_enabled!

  def index
    name, domain = Emoji.normalize(params[:id].to_s).split('@', 2)
    emoji = CustomEmoji.find_by(shortcode: name, domain: domain)
    accounts = Account.without_suspended
    accounts = accounts.not_excluded_by_account(current_account) if current_account
    scope = @status.proper.status_reactions.where(name: name, custom_emoji: emoji, account_id: accounts.select(:id))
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

  private

  def require_reactions_enabled!
    not_found unless Setting.nofan_reactions_enabled
  end
end
