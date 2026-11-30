# frozen_string_literal: true

require 'rails_helper'

RSpec.describe StatusReaction do
  before { Setting.nofan_reactions_enabled = true }

  it 'cleans up stored reactions when the post is deleted' do
    reaction = Fabricate(:status_reaction, custom_emoji: nil)
    reaction.status.destroy!
    expect(described_class.where(id: reaction.id)).to_not exist
  end

  it 'counts an emoji response as one interaction' do
    status = Fabricate(:status)
    original = status.favourites_count
    Fabricate(:status_reaction, status: status, custom_emoji: nil)
    expect(status.reload.favourites_count).to eq(original + 1)
  end

  it 'removes associated notifications when a custom emoji is deleted' do
    reaction = Fabricate(:status_reaction, name: 'localcat', custom_emoji: Fabricate(:custom_emoji, shortcode: 'localcat'))
    notification = Notification.create!(account: reaction.status.account, activity: reaction, type: :reaction)
    reaction.custom_emoji.destroy!
    expect(described_class.where(id: reaction.id)).to_not exist
    expect(Notification.where(id: notification.id)).to_not exist
  end
end
