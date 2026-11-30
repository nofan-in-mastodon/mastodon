# frozen_string_literal: true

require 'rails_helper'

RSpec.describe REST::NotificationSerializer do
  subject do
    serialized_record_json(
      notification,
      described_class,
      options: {
        scope: current_user,
        scope_name: :current_user,
        supported_notification_types: supported_types,
      }
    )
  end

  let(:supported_types) { [] }
  let(:current_user) { Fabricate(:user) }
  let(:notification) { Fabricate :notification }

  context 'when created_at is populated' do
    it 'parses as RFC 3339 datetime' do
      expect(subject)
        .to include(
          'created_at' => match_api_datetime_format
        )
    end
  end

  context 'with a Unicode reaction' do
    let(:reaction) { Fabricate(:status_reaction, name: '😂', custom_emoji: nil) }
    let(:notification) { Fabricate(:notification, type: :reaction, activity: reaction, account: current_user.account) }

    it 'defaults to a favourite while preserving the emoji metadata' do
      expect(subject).to include('type' => 'favourite', 'reaction' => { 'name' => '😂' })
    end

    context 'when the client supports reactions' do
      let(:supported_types) { ['reaction'] }

      it 'exposes the reaction type and its emoji' do
        expect(subject).to include('type' => 'reaction', 'reaction' => { 'name' => '😂' })
      end
    end
  end

  context 'with a remote custom emoji reaction' do
    let(:emoji) { Fabricate(:custom_emoji, shortcode: 'cat', domain: 'example.com') }
    let(:reaction) { Fabricate(:status_reaction, name: 'cat', custom_emoji: emoji) }
    let(:notification) { Fabricate(:notification, type: :reaction, activity: reaction, account: current_user.account) }

    it 'includes both image variants and the origin' do
      expect(subject.fetch('reaction')).to include('name' => 'cat@example.com', 'url' => a_string_starting_with('https://'), 'static_url' => a_string_starting_with('https://'))
    end
  end

  shared_examples 'with fallback notifications' do |type, fabricator|
    let(:notification) { Fabricate(:notification, type:, activity: Fabricate(fabricator), account: current_user.account) }

    it 'renders correctly' do
      expect(subject)
        .to include(
          'type' => type,
          'fallback' => include(
            'title' => anything,
            'summary' => anything
          )
        )
    end
  end

  it_behaves_like 'with fallback notifications', 'severed_relationships', :account_relationship_severance_event
  it_behaves_like 'with fallback notifications', 'moderation_warning', :account_warning
  it_behaves_like 'with fallback notifications', 'admin.report', :report
  it_behaves_like 'with fallback notifications', 'added_to_collection', :collection_item
  it_behaves_like 'with fallback notifications', 'collection_update', :collection
end
