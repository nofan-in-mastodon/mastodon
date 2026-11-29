# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Nofan snow settings' do
  context 'when browsing the site' do
    [true, false].each do |enabled|
      it "renders the configured snow flag #{enabled} without weakening CSP" do
        Setting.nofan_snow_enabled = enabled

        get '/about'

        expect(response).to have_http_status(200)
        expect(response.parsed_body.at_css('body')['data-nofan-snow-enabled']).to eq(enabled.to_s)
        expect(response.headers['Content-Security-Policy']).to include("default-src 'none'", "'wasm-unsafe-eval'", 'nonce-', "'sha256-")
        expect(response.headers['Content-Security-Policy']).to_not include("'unsafe-inline'", "'unsafe-eval'")
      end
    end
  end

  context 'when managing appearance' do
    before { sign_in Fabricate(:admin_user) }

    it 'offers the server snow switch' do
      get admin_settings_appearance_path

      expect(response).to have_http_status(200)
      expect(response.parsed_body.at_css('#form_admin_settings_nofan_snow_enabled')).to be_present
    end

    it 'saves and disables the shared boolean setting' do
      put admin_settings_appearance_path, params: { form_admin_settings: { nofan_snow_enabled: '1' } }

      expect(response).to redirect_to(admin_settings_appearance_path)
      expect(Setting.nofan_snow_enabled).to be true

      put admin_settings_appearance_path, params: { form_admin_settings: { nofan_snow_enabled: '0' } }

      expect(response).to redirect_to(admin_settings_appearance_path)
      expect(Setting.nofan_snow_enabled).to be false
    end
  end

  it 'rejects changes by an ordinary member' do
    sign_in Fabricate(:user)

    put admin_settings_appearance_path, params: { form_admin_settings: { nofan_snow_enabled: '1' } }

    expect(response).to have_http_status(403)
    expect(Setting.nofan_snow_enabled).to be false
  end
end
