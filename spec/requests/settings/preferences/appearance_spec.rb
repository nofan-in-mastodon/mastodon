# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Settings Preferences Appearance' do
  describe 'PUT /settings/preferences/appearance' do
    before { sign_in Fabricate(:user) }

    it 'gracefully handles invalid nested params' do
      put settings_preferences_appearance_path(user: 'invalid')

      expect(response)
        .to have_http_status(400)
    end
  end

  it 'shows translated reaction options and saves their values' do
    user = Fabricate(:user, locale: 'en')
    sign_in user
    Setting.nofan_reactions_enabled = true

    get settings_preferences_appearance_path
    expect(response).to have_http_status(200)
    expect(response.body).to include('Reaction bar visibility', 'Reaction order')
    expect(user.settings['web.reaction_bar_visibility']).to eq('auto')

    put settings_preferences_appearance_path, params: { user: { settings_attributes: { 'web.reaction_bar_visibility' => 'never', 'web.reaction_bar_order' => 'count' } } }
    expect(response).to redirect_to(settings_preferences_appearance_path)
    expect(user.reload.settings['web.reaction_bar_visibility']).to eq('never')
    expect(user.settings['web.reaction_bar_order']).to eq('count')
  end

end
