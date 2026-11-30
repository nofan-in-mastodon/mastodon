# frozen_string_literal: true

class Api::V1::Statuses::ReactionsController < Api::V1::Statuses::BaseController
  before_action -> { doorkeeper_authorize! :write, :'write:favourites' }
  before_action :require_user!
  before_action :require_reactions_enabled!
  skip_before_action :set_status, only: [:destroy]

  def create
    ReactService.new.call(current_account, @status, params[:id])
    render json: @status.reload, serializer: REST::StatusSerializer
  end

  alias update create

  def destroy
    @status = Status.find(params[:status_id]).proper
    removed = UnreactService.new.call(current_account, @status, params[:id])
    unless StatusPolicy.new(current_account, @status).show?
      return removed ? head(204) : not_found
    end

    render json: @status.reload, serializer: REST::StatusSerializer
  rescue ActiveRecord::RecordNotFound
    not_found
  end

  private

  def require_reactions_enabled!
    not_found unless Setting.nofan_reactions_enabled
  end
end
