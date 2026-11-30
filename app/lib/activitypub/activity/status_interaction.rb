# frozen_string_literal: true

class ActivityPub::Activity::StatusInteraction < ActivityPub::Activity
  CUSTOM_EMOJI_REGEX = /^:[^:]+:$/

  def perform
    uri = @json['id']
    return unless uri.is_a?(String) && uri.present? && uri.bytesize <= 2048

    status = status_from_uri(object_uri)
    return if status.nil? || !status.local? || delete_arrived_first?(uri)

    attributes = reaction_attributes
    return unless attributes || plain_like?

    @account.with_lock do
      return if delete_arrived_first?(uri)

      favourite = Favourite.find_or_initialize_by(account: @account, status: status)
      return if favourite.federation_uri == uri

      old_uri = favourite.federation_uri
      new_favourite = favourite.new_record?
      previous = favourite.status_reaction
      favourite.update!(federation_uri: uri)
      if attributes
        previous&.destroy!
        favourite.notification&.destroy! unless previous
        reaction = StatusReaction.create!(**attributes, favourite: favourite)
        ActiveRecord.after_all_transactions_commit { LocalNotificationWorker.perform_async(status.account_id, reaction.id, 'StatusReaction', 'reaction') }
      elsif previous || new_favourite
        previous&.destroy!
        ActiveRecord.after_all_transactions_commit { LocalNotificationWorker.perform_async(status.account_id, favourite.id, 'Favourite', 'favourite') }
        Trends.statuses.register(status)
      end
      delete_later!(old_uri) if old_uri.present?
    end
  rescue ActiveRecord::RecordInvalid
    nil
  end

  private

  def plain_like?
    false
  end

  def reaction_attributes
    return unless Setting.nofan_reactions_enabled

    content = @json['_misskey_reaction'] || @json['content']
    return unless content.is_a?(String) && content.present? && content.bytesize <= 512

    name = Emoji.normalize(content)
    return if name == StatusReactionValidator::DEFAULT

    if CUSTOM_EMOJI_REGEX.match?(name)
      name = name.delete(':')
      custom_emoji = process_emoji_tags(name, @json['tag'])
      return if custom_emoji.nil?
    end

    { name: name, custom_emoji: custom_emoji }
  end
end
