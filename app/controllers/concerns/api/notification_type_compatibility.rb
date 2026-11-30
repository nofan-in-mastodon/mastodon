# frozen_string_literal: true

module Api::NotificationTypeCompatibility
  extend ActiveSupport::Concern

  private

  def supported_notification_types
    declared = Array(params[:supported_types])
    return declared | ['reaction'] if Array(params[:types]).include?('reaction')

    params[:supported_types].nil? ? nil : declared
  end

  def compatible_notification_types(types)
    types = Array(types)
    return types if Array(supported_notification_types).include?('reaction') || types.exclude?('favourite')

    types | ['reaction']
  end
end
