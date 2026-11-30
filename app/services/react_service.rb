# frozen_string_literal: true

class ReactService < BaseService
  include Authorization
  include Payloadable

  def call(account, status, emoji, replace: false)
    raise Mastodon::NotPermittedError unless Setting.nofan_reactions_enabled

    status = status.proper
    authorize_with account, status, :react?
    name, domain = Emoji.normalize(emoji.to_s).split('@', 2)
    raise Mastodon::ValidationError, 'Remote custom emoji can only be reused on local posts' if domain.present? && !status.local?

    reaction = nil
    created = false
    removed = []
    account.with_lock do
      custom_emoji = CustomEmoji.find_by(shortcode: name, domain: domain)
      reaction = StatusReaction.find_by(account: account, status: status, name: name, custom_emoji: custom_emoji)
      if reaction.nil?
        if replace && StatusReactionValidator::LIMIT == 1
          removed = StatusReaction.where(account: account, status: status).to_a
          removed.each(&:destroy!)
        end
        reaction = StatusReaction.create!(account: account, status: status, name: name, custom_emoji: custom_emoji)
        created = true
      end
    end

    removed.each do |previous|
      next if status.account.local? || !status.account.activitypub?

      payload = JSON.generate(serialize_payload(previous, ActivityPub::UndoEmojiReactionSerializer))
      ActivityPub::DeliveryWorker.perform_async(payload, account.id, status.account.inbox_url)
    end

    if created
      Trends.statuses.register(status)
      create_notification(reaction)
      increment_statistics
    end
    reaction
  end

  private

  def create_notification(reaction)
    status = reaction.status

    if status.account.local?
      LocalNotificationWorker.perform_async(status.account_id, reaction.id, 'StatusReaction', 'reaction')
    elsif status.account.activitypub?
      ActivityPub::DeliveryWorker.perform_async(build_json(reaction), reaction.account_id, status.account.inbox_url)
    end
  end

  def increment_statistics
    ActivityTracker.increment('activity:interactions')
  end

  def build_json(reaction)
    JSON.generate(serialize_payload(reaction, ActivityPub::EmojiReactionSerializer))
  end
end
