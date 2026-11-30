# frozen_string_literal: true

class ActivityPub::Activity::EmojiReact < ActivityPub::Activity::StatusInteraction
  private

  def plain_like?
    Setting.nofan_reactions_enabled && ['❤', StatusReactionValidator::DEFAULT].include?(@json['content'])
  end
end
