// V237 script manifest: core loads first; large feature data/scripts load on first use.
// index.html remains a pure entry.  Add/disable modules here, not in index.html.
window.SZO_SCRIPT_GROUPS = {
  "page_autodata": [
    "data/map-taxonomy.js",
    "js/features/map-taxonomy.js",
    "js/features/autodata/core.js",
    "js/features/autodata/services.js",
    "js/pages/autodata-page.js"
  ],
  "data": [
    "data/box-sources.js",
    "js/box-source-rows.js",
    "data/refining-policy.js",
    "js/data/display-dictionary.js",
    "data/approved-status-descriptions.js",
    "js/data/type-maps.js",
    "data/build_meta.bundle.js",
    "data/asset_manifest.bundle.js",
    "js/data/asset-media.js",
    "data/item_series.bundle.js",
    "data/item_kind.bundle.js",
    "data/beasts.bundle.js"
  ],
  "data_soul": [
    "js/data/soul-data.js"
  ],
  "data_jiangshen": [
    "js/data/jiangshen/base-data.js",
    "js/data/jiangshen/star-multipliers-data.js",
    "js/data/jiangshen/combo-data.js",
    "js/data/jiangshen/progression-tables-data.js",
    "js/data/jiangshen-data.js"
  ],
  "data_training": [
    "js/data/training/meta-data.js",
    "js/data/training/group-01-data.js",
    "js/data/training/group-02-data.js",
    "js/data/training/group-03-data.js",
    "js/data/training/group-04-data.js",
    "js/data/training/group-05-data.js",
    "js/data/training/group-06-data.js",
    "js/data/training/group-07-data.js",
    "js/data/training/group-08-data.js",
    "js/data/training/group-09-data.js",
    "js/data/training/group-10-data.js",
    "js/data/training-data.js"
  ],
  "core": [
    "js/core/language.js",
    "js/core/chat.js",
    "js/core/app-settings.js",
    "js/utils/common-utils.js",
    "js/core/data-loader-utils.js",
    "js/core/app-core.js",
    "js/core/detail-preview.js",
    "js/core/config-loader.js",
    "js/core/ui-settings.js"
  ],
  "calc_jiangshen": [
    "js/calc/jiangshen-calc.js"
  ],
  "pages": [
    "data/map-taxonomy.js",
    "js/features/map-taxonomy.js",
    "data/jewels.js",
    "data/abyss-exchanges.js",
    "js/features/abyss-item.js",
    "data/equipment-taxonomy.js",
    "data/item-buffs.js",
    "data/item-contents.js",
    "data/item-trade.js",
    "data/recipe-flows.js",
    "js/pages/item-equipment-filters.js",
    "js/pages/item-filter-search.js",
    "js/pages/item-equipment-compare.js",
    "js/pages/monster-page.js",
    "js/data/item-notes.js",
    "js/pages/item-page.js",
    "js/pages/reverse-page.js",
    "js/pages/compound-page.js",
    "js/pages/map-page.js",
    "js/pages/qa-page.js",
    "js/pages/collectbook-page.js",
    "js/pages/shop-page.js",
    "js/pages/downloads-page.js"
  ],
  "page_monster": [
    "data/map-taxonomy.js",
    "js/features/map-taxonomy.js",
    "js/pages/monster-page.js"
  ],
  "page_item": [
    "data/jewels.js",
    "data/abyss-exchanges.js",
    "js/features/abyss-item.js",
    "data/equipment-taxonomy.js",
    "data/item-buffs.js",
    "data/item-contents.js",
    "data/item-trade.js",
    "data/recipe-flows.js",
    "js/pages/item-equipment-filters.js",
    "js/pages/item-filter-search.js",
    "js/pages/item-equipment-compare.js",
    "js/data/item-notes.js",
    "js/pages/item-page.js",
    "js/pages/reverse-page.js"
  ],
  "page_compound": [
    "data/equipment-taxonomy.js",
    "js/pages/item-filter-search.js",
    "js/pages/compound-page.js"
  ],
  "page_collect": [
    "js/pages/collectbook-page.js"
  ],
  "page_shop": [
    "js/pages/shop-page.js"
  ],
  "page_map": [
    "data/map-taxonomy.js",
    "js/features/map-taxonomy.js",
    "js/pages/map-page.js"
  ],
  "page_gems": ["data/jewels.js", "data/abyss-exchanges.js", "js/pages/gem-page.js"],
  "data_recipes": [
    "data/recipe-flows.js",
    "data/abyss-exchanges.js"
  ],
  "page_quest": [
    "js/pages/quest-page.js"
  ],
  "page_skill": [
    "js/pages/skill-page.js?rev=ime-2"
  ],
  "page_exchange": [
    "js/pages/exchange-page.js"
  ],
  "features_effects": [
    "js/features/effects-info.js"
  ],
  "page_events": [
    "js/pages/events-page.js"
  ],
  "page_updates": [
    "js/pages/updates-page.js"
  ],
  "page_qa": [
    "js/pages/qa-page.js"
  ],
  "page_downloads": [
    "js/pages/downloads-page.js"
  ],
  "page_trade": [
    "js/pages/trade-page.js"
  ],
  "share_card": [
    "js/vendor/html-to-image.js",
    "js/features/share-card.js"
  ],
  "page_mall": [
    "js/pages/mall-page.js"
  ],
  "page_worldmap": [
    "js/pages/worldmap-page.js"
  ],
  "features_equipment": [
    "js/features/equipment/display-and-random-sim.js",
    "js/features/equipment/special-equipment-filter.js",
    "js/features/equipment/stable-group-routing.js",
    "js/features/equipment/underboot-stable70.js",
    "js/features/equipment/stat-renderer.js",
    "js/features/equipment/taxonomy-filter.js",
    "js/features/equipment/accessory-menu-guard.js",
    "js/features/equipment/equipment-sort-fix.js"
  ],
  "features_soul": [
    "js/pages/soul-page.js",
    "js/pages/soul-data-page.js",
    "js/pages/soul-quick-force-fix.js",
    "js/pages/soul-series.js"
  ],
  "features_auth": [
    "js/features/auth/license-submit.js",
    "js/features/auth/license-countdown.js"
  ],
  "features_monster_item_safety": [
    "js/pages/monster-detail-fix.js",
    "js/features/safety/button-anchor-guard.js"
  ],
  "features_jiangshen": [
    "js/features/jiangshen/basic-compare-stars.js",
    "js/features/jiangshen/support-slots-compare.js"
  ],
  "enhancements": [],
  "enhancements_jiangshen": [
    "js/features/jiangshen/jiangshen-nav-final-guard.js",
    "js/features/jiangshen/excel-tables-fix.js",
    "js/features/jiangshen/main-compare-five.js",
    "js/features/jiangshen/jiang-unify.js"
  ]
};
window.SZO_SCRIPT_MANIFEST = [
  ...window.SZO_SCRIPT_GROUPS.data,
  ...window.SZO_SCRIPT_GROUPS.core,
  ...window.SZO_SCRIPT_GROUPS.features_auth,
  ...window.SZO_SCRIPT_GROUPS.features_monster_item_safety,
  ...window.SZO_SCRIPT_GROUPS.enhancements
];
