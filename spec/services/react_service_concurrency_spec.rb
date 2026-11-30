# frozen_string_literal: true

require 'rails_helper'

RSpec.describe ReactService, use_transactional_tests: false do
  it 'serializes simultaneous local selections with one interaction' do
    actor = Fabricate(:user).account
    status = Fabricate(:status)
    Setting.nofan_reactions_enabled = true
    errors = Queue.new
    multi_threaded_execution(2) do |i|
      ActiveRecord::Base.connection_pool.with_connection do
        described_class.new.call(Account.find(actor.id), Status.find(status.id), ['😂', '😎'][i])
      rescue ActiveRecord::RecordInvalid => e
        errors << e
      end
    end
    expect(StatusReaction.where(account: actor, status: status).count).to eq(1)
    expect(Favourite.where(account: actor, status: status).count).to eq(1)
    expect(errors.size).to eq(0)
  ensure
    status&.destroy!
    actor&.user&.destroy!
    actor&.destroy!
  end

  it 'serializes simultaneous replacements without losing the selected response' do
    actor = Fabricate(:user).account
    status = Fabricate(:status)
    Setting.nofan_reactions_enabled = true
    described_class.new.call(actor, status, '👍')
    errors = Queue.new
    multi_threaded_execution(2) do |i|
      ActiveRecord::Base.connection_pool.with_connection do
        described_class.new.call(Account.find(actor.id), Status.find(status.id), ['😂', '😎'][i])
      rescue => e
        errors << e
      end
    end
    expect(errors.size).to eq(0)
    expect(StatusReaction.where(account: actor, status: status).pluck(:name)).to contain_exactly(an_instance_of(String))
    expect(StatusReaction.where(account: actor, status: status).pick(:name)).to be_in(['😂', '😎'])
  ensure
    status&.destroy!
    actor&.user&.destroy!
    actor&.destroy!
  end
end
