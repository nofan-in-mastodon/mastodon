# frozen_string_literal: true

class FavouriteService < BaseService
  include Authorization

  # Favourite a status and notify remote user
  # @param [Account] account
  # @param [Status] status
  # @return [Favourite]
  def call(account, status, replace_reaction: false)
    status = status.proper
    authorize_with account, status, :favourite?

    account.with_lock do
      favourite = Favourite.find_by(account: account, status: status)
      previous = favourite&.status_reaction if replace_reaction
      return favourite if favourite && !previous

      favourite&.destroy!
      favourite = Favourite.create!(account: account, status: status)
      ActiveRecord.after_all_transactions_commit do
        Trends.statuses.register(status)
        create_notification(favourite, previous)
        increment_statistics
      end
      favourite
    end
  end

  private

  def create_notification(favourite, previous)
    status = favourite.status

    if status.account.local?
      LocalNotificationWorker.perform_async(status.account_id, favourite.id, 'Favourite', 'favourite')
    elsif status.account.activitypub?
      ActivityPub::StatusInteractionDelivery.call(favourite, removed: previous)
    end
  end

  def increment_statistics
    ActivityTracker.increment('activity:interactions')
  end
end
