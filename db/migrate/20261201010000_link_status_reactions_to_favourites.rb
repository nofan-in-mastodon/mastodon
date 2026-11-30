# frozen_string_literal: true

class LinkStatusReactionsToFavourites < ActiveRecord::Migration[8.1]
  def change
    add_column :favourites, :federation_uri, :string
    # The reaction table was shipped behind a disabled feature flag.
    safety_assured do
      add_reference :status_reactions, :favourite, index: { unique: true }, foreign_key: { on_delete: :cascade }
    end
  end
end
