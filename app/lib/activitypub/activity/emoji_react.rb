# frozen_string_literal: true

class ActivityPub::Activity::EmojiReact < ActivityPub::Activity
  CUSTOM_EMOJI_REGEX = /^:[^:]+:$/

  def perform
    return unless Setting.nofan_reactions_enabled

    original_status = status_from_uri(object_uri)
    return unless @json['content'].is_a?(String) && @json['content'].bytesize <= 512

    name = Emoji.normalize(@json['content'])
    return if original_status.nil? ||
              !original_status.account.local? ||
              delete_arrived_first?(@json['id'])

    if CUSTOM_EMOJI_REGEX.match?(name)
      name = name.delete(':')
      custom_emoji = process_emoji_tags(name, @json['tag'])

      return if custom_emoji.nil?
    end

    return if @account.reacted?(original_status, name, custom_emoji)

    reaction = @account.with_lock { original_status.status_reactions.find_or_create_by!(account: @account, name: name, custom_emoji: custom_emoji) }

    LocalNotificationWorker.perform_async(original_status.account_id, reaction.id, 'StatusReaction', 'reaction')
  rescue ActiveRecord::RecordInvalid
    nil
  end
end
