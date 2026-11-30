# frozen_string_literal: true

class UnreactService < BaseService
  def call(account, status, emoji)
    name, domain = Emoji.normalize(emoji.to_s).split('@', 2)
    account.with_lock do
      favourite = Favourite.find_by(account: account, status: status.proper)
      reaction = favourite&.status_reaction
      if name == StatusReactionValidator::DEFAULT && domain.nil?
        return if reaction
      else
        return unless reaction && reaction.name == name && reaction.custom_emoji&.domain == domain
      end
      return unless favourite

      UnfavouriteService.new.remove(favourite)
      reaction || favourite
    end
  end
end
