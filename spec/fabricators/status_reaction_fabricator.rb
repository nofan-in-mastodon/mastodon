# frozen_string_literal: true

Fabricator(:status_reaction) do
  account
  status
  favourite { |attrs| Fabricate(:favourite, account: attrs[:account], status: attrs[:status]) }
  name '👍'
  custom_emoji
end
