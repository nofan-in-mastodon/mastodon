# frozen_string_literal: true

require 'rails_helper'

RSpec.describe StatusReactionsPresenter do
  before { Setting.nofan_reactions_enabled = true }

  it 'keeps identically named emoji from different origins separate' do
    actor = Fabricate(:account, domain: 'actor.example')
    status = Fabricate(:status)
    a = Fabricate(:custom_emoji, shortcode: 'cat', domain: 'a.example')
    b = Fabricate(:custom_emoji, shortcode: 'cat', domain: 'b.example')
    [a, b].each { |emoji| StatusReaction.create!(account: actor, status: status, name: 'cat', custom_emoji: emoji) }
    reactions = described_class.map([status.id], actor.id).fetch(status.id)
    expect(reactions.map(&:custom_emoji)).to contain_exactly(a, b)
    expect(reactions.map(&:me)).to eq([true, true])
  end

  it 'keeps viewer state separate and never includes another viewer as me' do
    actor = Fabricate(:account)
    status = Fabricate(:status)
    StatusReaction.create!(account: actor, status: status, name: '😂')
    expect(described_class.map([status.id], nil).fetch(status.id).first.me).to be false
    expect(described_class.map([status.id], actor.id).fetch(status.id).first.me).to be true
  end

  it 'hides all reactions when the feature is disabled' do
    Setting.nofan_reactions_enabled = false
    expect(described_class.map([1], nil)).to eq({})
  end
end
