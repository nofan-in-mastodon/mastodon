# frozen_string_literal: true

class ActivityPub::StatusInteractionDeliveryWorker
  include Sidekiq::Worker

  sidekiq_options queue: 'push', retry: 16, dead: false

  def perform(activities, account_id, inbox)
    activities.each { |payload| ActivityPub::DeliveryWorker.new.perform(payload, account_id, inbox) }
  end
end
