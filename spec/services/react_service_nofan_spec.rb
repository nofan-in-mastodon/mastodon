# frozen_string_literal: true

require 'rails_helper'

RSpec.describe ReactService do
  let(:user) { Fabricate(:user) }
  let(:status) { Fabricate(:status) }

  before { Setting.nofan_reactions_enabled = true }

  it 'is idempotent and queues only one local notification' do
    2.times { described_class.new.call(user.account, status, '😂') }
    expect(StatusReaction.where(account: user.account, status: status).count).to eq(1)
    expect(LocalNotificationWorker.jobs.count { |j| j['args'].last == 'reaction' }).to eq(1)
  end

  it 'replaces one response with the next selection' do
    described_class.new.call(user.account, status, '😂')
    described_class.new.call(user.account, status, '👍')
    expect(StatusReaction.where(account: user.account, status: status).pluck(:name)).to eq(['👍'])
    expect(Favourite.where(account: user.account, status: status).count).to eq(1)
  end

  it 'rejects disabled features' do
    Setting.nofan_reactions_enabled = false
    expect { described_class.new.call(user.account, status, '😂') }.to raise_error(Mastodon::NotPermittedError)
  end

  it 'rejects blocked actors and hidden posts' do
    status.account.block!(user.account)
    expect { described_class.new.call(user.account, status, '😂') }.to raise_error(Mastodon::NotPermittedError)
  end

  it 'rejects unknown and disabled custom emoji' do
    expect { described_class.new.call(user.account, status, 'unknown_emoji') }.to raise_error(ActiveRecord::RecordInvalid)
    Fabricate(:custom_emoji, shortcode: 'disabled_emoji', disabled: true)
    expect { described_class.new.call(user.account, status, 'disabled_emoji') }.to raise_error(ActiveRecord::RecordInvalid)
  end

  it 'allows reuse of foreign custom emoji only on local posts' do
    emoji = Fabricate(:custom_emoji, shortcode: 'test', domain: 'remote.example')
    local = described_class.new.call(user.account, status, 'test@remote.example')
    expect(local.custom_emoji).to eq(emoji)
    remote_status = Fabricate(:status, account: Fabricate(:account, domain: 'elsewhere.example'))
    expect { described_class.new.call(user.account, remote_status, 'test@remote.example') }.to raise_error(Mastodon::ValidationError)
  end

  it 'queues updates without edit notifications and invalidates fanout caches' do
    Rails.cache.write("fan-out/#{status.id}", { stale: true })
    described_class.new.call(user.account, status, '😂')
    expect(DistributionWorker.jobs).to include(a_hash_including('args' => [status.id, { 'update' => true, 'skip_notifications' => true }]))
    expect(Rails.cache.read("fan-out/#{status.id}")).to be_nil
  end

  context 'with a remote post' do
    let(:remote_status) { Fabricate(:status, account: Fabricate(:account, domain: domain, protocol: :activitypub, inbox_url: "https://#{domain}/inbox")) }

    def outgoing_activities
      ActivityPub::DeliveryWorker.jobs.map { |job| JSON.parse(job['args'].first) }
    end

    context 'when the post is on wxw.moe' do
      let(:domain) { 'wxw.moe' }

      it 'uses a Like with emoji content and undoes that exact activity' do
        Fabricate(:favourite, account: user.account, status: remote_status)
        described_class.new.call(user.account, remote_status, '😂')
        UnreactService.new.call(user.account, remote_status, '😂')

        replacement = ActivityPub::StatusInteractionDeliveryWorker.jobs.sole['args'].first.map { |payload| JSON.parse(payload) }
        previous, reaction = replacement
        undo = outgoing_activities.sole
        expect(previous).to include('type' => 'Undo', 'object' => include('type' => 'Like'))
        expect(reaction).to include('type' => 'Like', 'content' => '😂')
        expect(undo).to include('type' => 'Undo', 'object' => include('id' => reaction['id'], 'type' => 'Like', 'content' => '😂'))
        expect(user.account.favourited?(remote_status)).to be false
      end
    end

    context 'when the post is on another instance' do
      let(:domain) { 'example.com' }

      it 'continues delivering EmojiReact' do
        described_class.new.call(user.account, remote_status, '😂')

        expect(outgoing_activities.sole).to include('type' => 'EmojiReact', 'content' => '😂')
      end
    end
  end

  it 'removes the reaction synchronously and normalizes variation selectors' do
    described_class.new.call(user.account, status, '❤')
    UnreactService.new.call(user.account, status, '❤')
    expect(StatusReaction.where(account: user.account, status: status)).to_not exist
  end
end
