# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Reaction UX endpoints', :inline_jobs do
  let(:user) { Fabricate(:user) }
  let(:status) { Fabricate(:status) }
  let(:token) { Fabricate(:accessible_access_token, resource_owner_id: user.id, scopes: 'read:accounts write:favourites') }
  let(:headers) { { 'Authorization' => "Bearer #{token.token}" } }

  before { Setting.nofan_reactions_enabled = true }

  def choose(name)
    put "/api/v1/statuses/#{status.id}/react/#{CGI.escape(name)}", headers: headers
  end

  def accounts(name, params = {})
    get "/api/v1/statuses/#{status.id}/reactions/#{CGI.escape(name)}/accounts", headers: headers, params: params
  end

  it 'uses the same interaction for a favourite and a response' do
    FavouriteService.new.call(user.account, status)
    ReactService.new.call(user.account, status, '😂')
    count = status.reload.favourites_count
    choose('❤️')
    expect(response).to have_http_status(200)
    expect(user.account.status_reactions.where(status: status)).to_not exist
    expect(user.account.favourites.where(status: status)).to exist
    expect(status.reload.favourites_count).to eq(count)
    expect(response.parsed_body['reactions']).to contain_exactly(include('name' => '❤️', 'me' => true))
  end

  it 'keeps the original favourite endpoints compatible with an emoji selection' do
    post "/api/v1/statuses/#{status.id}/favourite", headers: headers
    expect(response.parsed_body).to include('favourited' => true, 'favourites_count' => 1)

    choose('😂')
    expect(response.parsed_body['reactions']).to contain_exactly(include('name' => '😂', 'me' => true))
    post "/api/v1/statuses/#{status.id}/favourite", headers: headers
    expect(response.parsed_body['reactions']).to contain_exactly(include('name' => '😂', 'me' => true))

    post "/api/v1/statuses/#{status.id}/unfavourite", headers: headers
    expect(response.parsed_body).to include('favourited' => false, 'favourites_count' => 0, 'reactions' => [])
    expect(status.reload.status_reactions).to be_empty
  end

  it 'lists default heart responders without including emoji responders' do
    plain = Fabricate(:account)
    FavouriteService.new.call(plain, status)
    ReactService.new.call(user.account, status, '😂')

    accounts('❤️')
    expect(response.parsed_body['accounts'].pluck('id')).to eq([plain.id.to_s])
  end

  it 'rolls back removal if the replacement is invalid' do
    ReactService.new.call(user.account, status, '😂')
    choose('not_an_emoji')
    expect(response).to have_http_status(422)
    expect(user.account.status_reactions.where(status: status).pluck(:name)).to eq(['😂'])
  end

  it 'makes repeated selections idempotent' do
    2.times { choose('😂') }
    expect(response).to have_http_status(200)
    expect(user.account.status_reactions.where(status: status).count).to eq(1)
  end

  it 'does not allow an unauthorized private post to be replaced or listed' do
    status.update!(visibility: :private)
    choose('😂')
    expect(response).to have_http_status(404)
    accounts('😂')
    expect(response).to have_http_status(404)
  end

  it 'rejects all new endpoints when the administrator disables reactions' do
    Setting.nofan_reactions_enabled = false
    choose('😂')
    expect(response).to have_http_status(404)
    accounts('😂')
    expect(response).to have_http_status(404)
  end

  it 'does not let a read token change reactions' do
    token.update!(scopes: 'read:accounts')
    choose('😂')
    expect(response).to have_http_status(403)
  end

  it 'does not let a write token read accounts' do
    token.update!(scopes: 'write:favourites')
    accounts('😂')
    expect(response).to have_http_status(403)
  end

  it 'paginates without duplicates and only returns users of the requested emoji' do
    actors = Array.new(3) { Fabricate(:account) }
    actors.each { |actor| ReactService.new.call(actor, status, '😂') }
    ReactService.new.call(Fabricate(:account), status, '❤️')
    accounts('😂', limit: 2)
    expect(response).to have_http_status(200)
    first = response.parsed_body
    expect(first['accounts'].length).to eq(2)
    expect(first['next_max_id']).to be_present
    accounts('😂', limit: 2, max_id: first['next_max_id'])
    last = response.parsed_body
    expect(last['next_max_id']).to be_nil
    expect((first['accounts'] + last['accounts']).pluck('id')).to match_array(actors.map { |a| a.id.to_s })
  end

  it 'filters suspended and blocked accounts from the list' do
    blocked = Fabricate(:account)
    suspended = Fabricate(:account)
    [blocked, suspended, user.account].each { |actor| ReactService.new.call(actor, status, '😂') }
    user.account.block!(blocked)
    suspended.update!(suspended_at: Time.current)
    accounts('😂')
    expect(response).to have_http_status(200)
    expect(response.parsed_body['accounts'].pluck('id')).to eq([user.account_id.to_s])
  end

  it 'marks matching remote emoji and lists responders across the matched sources only' do
    local = Fabricate(:custom_emoji, shortcode: 'localcat')
    remote = Fabricate(:custom_emoji, shortcode: 'localcat', domain: 'a.example')
    other = Fabricate(:custom_emoji, shortcode: 'localcat', domain: 'b.example')
    remote.update_columns(image_file_size: local.image_file_size, image_content_type: local.image_content_type)
    other.update_columns(image_file_size: local.image_file_size + 1)
    local_actor, remote_actor, other_actor = Array.new(3) { Fabricate(:account) }
    [[local_actor, local], [remote_actor, remote], [other_actor, other]].each do |actor, emoji|
      Fabricate(:status_reaction, status: status, account: actor, name: 'localcat', custom_emoji: emoji)
    end

    rows = StatusReactionsPresenter.map([status.id], nil).fetch(status.id)
    expect(rows.select(&:match).map(&:custom_emoji)).to eq([remote])

    accounts('localcat', merged: 'true')
    expect(response).to have_http_status(200)
    expect(response.parsed_body['accounts'].pluck('id')).to contain_exactly(local_actor.id.to_s, remote_actor.id.to_s)

    accounts('localcat@a.example')
    expect(response).to have_http_status(200)
    expect(response.parsed_body['accounts'].pluck('id')).to eq([remote_actor.id.to_s])
  end
end
