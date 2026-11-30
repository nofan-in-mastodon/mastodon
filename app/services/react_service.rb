# frozen_string_literal: true

class ReactService < BaseService
  include Authorization

  def call(account, status, emoji)
    raise Mastodon::NotPermittedError unless Setting.nofan_reactions_enabled

    status = status.proper
    authorize_with account, status, :react?
    name, domain = Emoji.normalize(emoji.to_s).split('@', 2)
    return FavouriteService.new.call(account, status, replace_reaction: true) if name == StatusReactionValidator::DEFAULT && domain.nil?

    raise Mastodon::ValidationError, 'Remote custom emoji can only be reused on local posts' if domain.present? && !status.local?

    account.with_lock do
      favourite = Favourite.find_or_initialize_by(account: account, status: status)
      previous = favourite.status_reaction
      custom_emoji = CustomEmoji.find_by(shortcode: name, domain: domain)
      return previous if previous && previous.name == name && previous.custom_emoji_id == custom_emoji&.id

      removed = previous || (favourite if favourite.persisted?)
      favourite.save! if favourite.new_record?
      previous&.destroy!
      favourite.notification&.destroy! unless previous
      reaction = StatusReaction.create!(favourite: favourite, name: name, custom_emoji: custom_emoji)
      ActiveRecord.after_all_transactions_commit { notify(reaction, removed) }
      reaction
    end
  end

  private

  def notify(reaction, removed)
    status = reaction.status
    if status.account.local?
      LocalNotificationWorker.perform_async(status.account_id, reaction.id, 'StatusReaction', 'reaction')
    elsif status.account.activitypub?
      ActivityPub::StatusInteractionDelivery.call(reaction, removed: removed)
    end
    Trends.statuses.register(status)
    ActivityTracker.increment('activity:interactions')
  end
end
