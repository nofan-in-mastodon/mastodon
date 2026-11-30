# frozen_string_literal: true

class UnfavouriteService < BaseService
  def call(account, status)
    account.with_lock { remove(Favourite.find_by!(account: account, status: status.proper)) }
  end

  # Called with the account lock held.
  def remove(favourite)
    status = favourite.status
    removed = favourite.status_reaction || favourite
    favourite.destroy!
    ActiveRecord.after_all_transactions_commit { ActivityPub::StatusInteractionDelivery.call(nil, removed: removed) } if !status.account.local? && status.account.activitypub?
    favourite
  end
end
