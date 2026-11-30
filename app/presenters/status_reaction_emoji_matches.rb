# frozen_string_literal: true

class StatusReactionEmojiMatches
  def self.call(emojis)
    remote = emojis.select { |emoji| emoji.domain.present? }
    return {} if remote.empty?

    local = CustomEmoji.where(domain: nil, disabled: false, shortcode: remote.map(&:shortcode)).index_by(&:shortcode)
    remote.each_with_object({}) do |emoji, matches|
      candidate = local[emoji.shortcode]
      next unless candidate && emoji.image_file_size.present? && candidate.image_file_size == emoji.image_file_size
      next unless candidate.image_content_type == emoji.image_content_type

      matches[emoji.id] = candidate
    end
  end
end
