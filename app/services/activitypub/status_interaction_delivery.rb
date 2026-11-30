# frozen_string_literal: true

class ActivityPub::StatusInteractionDelivery
  include Payloadable

  def self.call(current, removed:)
    new.call(current, removed: removed)
  end

  def call(current, removed:)
    interaction = current || removed
    inbox = interaction.status.account.inbox_url
    activities = []
    activities << payload_for(removed, undo: true) if removed
    activities << payload_for(current, undo: false) if current
    if activities.one?
      ActivityPub::DeliveryWorker.perform_async(activities.first, interaction.account_id, inbox)
    else
      ActivityPub::StatusInteractionDeliveryWorker.perform_async(activities, interaction.account_id, inbox)
    end
  end

  private

  def payload_for(interaction, undo:)
    serializer = if interaction.is_a?(StatusReaction)
                   undo ? ActivityPub::UndoEmojiReactionSerializer : ActivityPub::EmojiReactionSerializer
                 else
                   undo ? ActivityPub::UndoLikeSerializer : ActivityPub::LikeSerializer
                 end
    serialize_payload(interaction, serializer).to_json
  end
end
