# frozen_string_literal: true

class StatusReactionsPresenter
  class Reaction < ActiveModelSerializers::Model
    attributes :name, :custom_emoji, :count, :me, :match
  end

  def self.map(status_ids, account_id)
    return {} unless Setting.nofan_reactions_enabled

    scope = StatusReaction.where(status_id: status_ids)
    counts = scope.group(:status_id, :name, :custom_emoji_id).order(Arel.sql('MIN(status_reactions.id)')).count
    emojis = CustomEmoji.where(id: counts.keys.filter_map(&:last)).index_by(&:id)
    matches = StatusReactionEmojiMatches.call(emojis.values)
    own = account_id ? scope.where(account_id: account_id).pluck(:status_id, :name, :custom_emoji_id).to_set : Set.new
    rows = counts.each_with_object({}) do |((status_id, name, emoji_id), count), map|
      (map[status_id] ||= []) << Reaction.new(name: name, custom_emoji: emojis[emoji_id], count: count, me: own.include?([status_id, name, emoji_id]), match: matches.key?(emoji_id))
    end
    owned_likes = account_id ? Favourite.where(status_id: status_ids, account_id: account_id).pluck(:status_id).to_set : Set.new
    own_emoji = own.to_set(&:first)
    StatusStat.where(status_id: status_ids).where('favourites_count > 0').pluck(:status_id, :favourites_count).each do |status_id, total|
      reactions = rows[status_id] || []
      default_count = total - reactions.sum(&:count)
      next if default_count <= 0

      rows[status_id] = [Reaction.new(name: StatusReactionValidator::DEFAULT, count: default_count, me: owned_likes.include?(status_id) && !own_emoji.include?(status_id)), *reactions]
    end
    rows
  end
end
