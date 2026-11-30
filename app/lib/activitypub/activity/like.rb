# frozen_string_literal: true

class ActivityPub::Activity::Like < ActivityPub::Activity::StatusInteraction
  private

  def plain_like?
    true
  end
end
