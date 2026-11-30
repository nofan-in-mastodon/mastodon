# frozen_string_literal: true

class Api::V1::Statuses::ReactionsController < Api::V1::Statuses::BaseController
  before_action -> { doorkeeper_authorize! :write, :'write:favourites' }
  before_action :require_user!
  before_action :require_reactions_enabled!
  skip_before_action :set_status, only: [:destroy]

  def create
    ReactService.new.call(current_account, @status, params[:id])
    render json: @status, serializer: REST::StatusSerializer
  end

  def update
    ReactService.new.call(current_account, @status, params[:id], replace: true)
    render json: @status, serializer: REST::StatusSerializer
  end

  def destroy
    name, domain = Emoji.normalize(params[:id].to_s).split('@', 2)
    emoji = CustomEmoji.find_by(shortcode: name, domain: domain)
    reaction = current_account.status_reactions.find_by(status_id: params[:status_id], name: name, custom_emoji: emoji)
    @status = reaction&.status || Status.find(params[:status_id])
    UnreactService.new.call(current_account, @status, params[:id]) if reaction
    unless StatusPolicy.new(current_account, @status).show?
      return reaction ? head(204) : not_found
    end

    render json: @status, serializer: REST::StatusSerializer
  rescue ActiveRecord::RecordNotFound
    not_found
  end

  private

  def require_reactions_enabled!
    not_found unless Setting.nofan_reactions_enabled
  end
end
