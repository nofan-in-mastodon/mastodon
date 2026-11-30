# frozen_string_literal: true

class REST::StatusReactionSerializer < REST::ReactionSerializer
  attribute :match, if: -> { object.match }

  def name
    return object.name if object.custom_emoji&.domain.blank?

    "#{object.name}@#{object.custom_emoji.domain}"
  end
end
