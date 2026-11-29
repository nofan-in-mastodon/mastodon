# frozen_string_literal: true

require 'rails_helper'

RSpec.describe ReactService, use_transactional_tests: false do
  it 'serializes simultaneous local reactions and does not exceed the quota' do
    actor = Fabricate(:user).account
    status = Fabricate(:status)
    Setting.nofan_reactions_enabled = true
    errors = Queue.new
    multi_threaded_execution(2) do |i|
      ActiveRecord::Base.connection_pool.with_connection do
        described_class.new.call(Account.find(actor.id), Status.find(status.id), ['😂', '❤️'][i])
      rescue ActiveRecord::RecordInvalid => e
        errors << e
      end
    end
    expect(StatusReaction.where(account: actor, status: status).count).to eq(1)
    expect(errors.size).to eq(1)
  ensure
    status&.destroy!
    actor&.user&.destroy!
    actor&.destroy!
  end
end
