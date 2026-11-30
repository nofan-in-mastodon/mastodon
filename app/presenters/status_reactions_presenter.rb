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
    counts.each_with_object({}) do |((status_id, name, emoji_id), count), map|
      (map[status_id] ||= []) << Reaction.new(name: name, custom_emoji: emojis[emoji_id], count: count, me: own.include?([status_id, name, emoji_id]), match: matches.key?(emoji_id))
    end
  end
end
