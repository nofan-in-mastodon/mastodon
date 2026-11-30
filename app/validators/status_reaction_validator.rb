# frozen_string_literal: true

class StatusReactionValidator < ActiveModel::Validator
  SUPPORTED_EMOJIS = JSON.load_file(Rails.root.join('app', 'javascript', 'mastodon', 'features', 'emoji', 'emoji_map.json').to_s).keys.freeze
  LIMIT = 1
  DEFAULT = '❤️'

  def validate(reaction)
    return if reaction.name.blank? || reaction.custom_emoji_id.present? || SUPPORTED_EMOJIS.include?(reaction.name)

    reaction.errors.add(:name, I18n.t('reactions.errors.unrecognized_emoji'))
  end
end
