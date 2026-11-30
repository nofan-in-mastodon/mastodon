# frozen_string_literal: true

class UserSettings
  class Error < StandardError; end
  class KeyError < Error; end

  include UserSettings::DSL
  include UserSettings::Glue

  setting :always_send_emails, default: false
  setting :aggregate_reblogs, default: true
  setting :flavour, default: -> { ::Setting.flavour }
  setting :skin, default: -> { ::Setting.skin }
  # Virtual: only exists so `flavour_and_skin` params are permitted.
  # The reader/writer below pair it with the two keys above; it is
  # never stored under its own name.
  setting :flavour_and_skin, default: nil
  setting :noindex, default: -> { ::Setting.noindex }
  setting :show_application, default: true
  setting :default_content_type, default: 'text/plain', in: HtmlAwareFormatter::STATUS_MIME_TYPES
  setting :show_content_type_choice, default: true
  setting :default_language, default: nil
  setting :default_sensitive, default: false
  setting :default_privacy, default: nil, in: %w(public unlisted private)
  setting :on_this_day_enabled, default: true
  setting :default_quote_policy, default: 'public', in: %w(public followers nobody)
  setting :email_subscriptions, default: false
  setting :display_own_boosts, default: false
  setting :display_own_posts, default: true

  namespace :wxw_emoji do
    setting :picks, default: nil
    setting :order, default: nil
    setting :numbered, default: true
  end

  setting_inverse_alias :indexable, :noindex

  namespace :web do
    setting :reaction_bar_visibility, default: 'always', in: %w(auto always never)
    setting :reaction_favourite_button, default: 'direct', in: %w(direct tray)
    setting :reaction_bar_merge, default: 'auto', in: %w(auto always separate)
    setting :reaction_bar_order, default: 'auto', in: %w(auto arrival count available)
    setting :advanced_layout, default: false
    setting :trends, default: true
    setting :use_blurhash, default: true
    setting :use_pending_items, default: false
    setting :use_system_font, default: false
    setting :use_system_scrollbars, default: false
    setting :disable_swiping, default: false
    setting :disable_hover_cards, default: false
    setting :delete_modal, default: true
    setting :reblog_modal, default: false
    setting :quick_boosting, default: false
    setting :missing_alt_text_modal, default: true
    setting :reduce_motion, default: false
    setting :expand_content_warnings, default: false
    setting :display_media, default: 'default', in: %w(hide_all default show_all)
    setting :auto_play, default: false
    setting :emoji_style, default: 'auto', in: %w(auto native twemoji)
    setting :color_scheme, default: 'auto', in: %w(auto light dark)
    setting :contrast, default: 'auto', in: %w(auto high)
    setting :theme_color, default: 'indigo' # TODO: dynamic inclusion checking?
    setting :show_stats_in_feed, default: true
  end

  namespace :notification_emails do
    setting :follow, default: true
    setting :reblog, default: false
    setting :favourite, default: false
    setting :reaction, default: false
    setting :mention, default: true
    setting :quote, default: true
    setting :follow_request, default: true
    setting :report, default: true
    setting :pending_account, default: true
    setting :trends, default: true
    setting :appeal, default: true
    setting :software_updates, default: 'critical', in: %w(none critical patch all)
    setting :end_of_support, default: true
    setting :moderation_suggestions, default: true
  end

  namespace :interactions do
    setting :must_be_follower, default: false
    setting :must_be_following, default: false
    setting :must_be_following_dm, default: false
  end

  def initialize(original_hash)
    @original_hash = original_hash || {}
  end

  def [](key)
    definition = self.class.definition_for(key)

    raise KeyError, "Undefined setting: #{key}" if definition.nil?

    definition.value_for(key, @original_hash[definition.key])
  end

  def []=(key, value)
    definition = self.class.definition_for(key)

    raise KeyError, "Undefined setting: #{key}" if definition.nil?

    typecast_value = definition.type_cast(value)

    raise ArgumentError, "Invalid value for setting #{definition.key}: #{typecast_value}" if definition.in.present? && definition.in.exclude?(typecast_value)

    if typecast_value.nil?
      @original_hash.delete(definition.key)
    else
      @original_hash[definition.key] = definition.value_for(key, typecast_value)
    end
  end

  def update(params)
    params.each do |k, v|
      next if v.nil?

      if respond_to?("#{k}=")
        public_send("#{k}=", v)
      else
        self[k] = v
      end
    end
  end

  keys.each do |key|
    define_method(key) do
      self[key]
    end
  end

  # Composite of the `flavour` and `skin` keys, written by the grouped
  # flavour/skin selector as a `flavour/skin` string. Persisted as the
  # two underlying keys so they stay independently readable.
  def flavour_and_skin
    "#{self['flavour']}/#{Themes.instance.canonical_skin(self['flavour'], self['skin'])}"
  end

  def flavour_and_skin=(value)
    flavour, skin = value.to_s.split('/', 2)
    self['flavour'] = flavour.presence
    self['skin'] = Themes.instance.canonical_skin(flavour, skin.presence)
  end

  def as_json
    @original_hash
  end
end
