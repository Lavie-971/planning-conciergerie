# Historique des migrations Supabase

Projet : `planning-conciergerie` (`pezxvjollptmwmadykfk`). État relevé le 2 décembre 2026.

**58 migrations historiques conservées sans modification dans `supabase/migrations-archive/legacy/`.** La base utilise la baseline `20261130150000_baseline_current_application_schema.sql`, suivie de migrations complémentaires versionnées. La migration `20261202082355_owner_portal_commission_mode.sql` transmet désormais le mode de commission explicite au portail propriétaire. Les migrations historiques ont été récupérées depuis les tableaux `statements` conservés par PostgreSQL ; elles n'ont pas été rejouées sur la base de production.

| Version | Nom enregistré dans Supabase | Source SQL |
|---|---|---|
| `20261124202857` | `make_keepalive_rpc_safe_for_anon` | [20261124202857_make_keepalive_rpc_safe_for_anon.sql](migrations-archive/legacy/20261124202857_make_keepalive_rpc_safe_for_anon.sql) |
| `20261124203003` | `increase_ical_cron_http_timeout` | [20261124203003_increase_ical_cron_http_timeout.sql](migrations-archive/legacy/20261124203003_increase_ical_cron_http_timeout.sql) |
| `20261125143359` | `create_public_vacation_listings` | [20261125143359_create_public_vacation_listings.sql](migrations-archive/legacy/20261125143359_create_public_vacation_listings.sql) |
| `20261125144716` | `create_public_booking_requests` | [20261125144716_create_public_booking_requests.sql](migrations-archive/legacy/20261125144716_create_public_booking_requests.sql) |
| `20261125144738` | `add_public_booking_workflow_functions` | [20261125144738_add_public_booking_workflow_functions.sql](migrations-archive/legacy/20261125144738_add_public_booking_workflow_functions.sql) |
| `20261125144750` | `add_manager_public_booking_request_list` | [20261125144750_add_manager_public_booking_request_list.sql](migrations-archive/legacy/20261125144750_add_manager_public_booking_request_list.sql) |
| `20261125144824` | `restrict_public_site_activation_to_admin` | [20261125144824_restrict_public_site_activation_to_admin.sql](migrations-archive/legacy/20261125144824_restrict_public_site_activation_to_admin.sql) |
| `20261125144935` | `protect_public_booking_overlaps` | [20261125144935_protect_public_booking_overlaps.sql](migrations-archive/legacy/20261125144935_protect_public_booking_overlaps.sql) |
| `20261125144944` | `expire_stale_public_booking_requests_in_manager_list` | [20261125144944_expire_stale_public_booking_requests_in_manager_list.sql](migrations-archive/legacy/20261125144944_expire_stale_public_booking_requests_in_manager_list.sql) |
| `20261125192746` | `add_public_site_image_uploads` | [20261125192746_add_public_site_image_uploads.sql](migrations-archive/legacy/20261125192746_add_public_site_image_uploads.sql) |
| `20261125193553` | `gate_public_booking_requests_on_site_approval` | [20261125193553_gate_public_booking_requests_on_site_approval.sql](migrations-archive/legacy/20261125193553_gate_public_booking_requests_on_site_approval.sql) |
| `20261125193718` | `require_site_approval_for_booking_notifications` | [20261125193718_require_site_approval_for_booking_notifications.sql](migrations-archive/legacy/20261125193718_require_site_approval_for_booking_notifications.sql) |
| `20261125200241` | `add_editable_public_site_texts` | [20261125200241_add_editable_public_site_texts.sql](migrations-archive/legacy/20261125200241_add_editable_public_site_texts.sql) |
| `20261125215806` | `create_guest_reviews` | [20261125215806_create_guest_reviews.sql](migrations-archive/legacy/20261125215806_create_guest_reviews.sql) |
| `20261125233627` | `secure_public_views_with_invoker_rls` | [20261125233627_secure_public_views_with_invoker_rls.sql](migrations-archive/legacy/20261125233627_secure_public_views_with_invoker_rls.sql) |
| `20261125233633` | `restrict_privileged_rpc_execution` | [20261125233633_restrict_privileged_rpc_execution.sql](migrations-archive/legacy/20261125233633_restrict_privileged_rpc_execution.sql) |
| `20261125233659` | `grant_minimal_public_columns_and_index_foreign_keys` | [20261125233659_grant_minimal_public_columns_and_index_foreign_keys.sql](migrations-archive/legacy/20261125233659_grant_minimal_public_columns_and_index_foreign_keys.sql) |
| `20261126104044` | `hardening_grants_and_field_limits` | [20261126104044_hardening_grants_and_field_limits.sql](migrations-archive/legacy/20261126104044_hardening_grants_and_field_limits.sql) |
| `20261126154330` | `secure_full_apartment_deletion` | [20261126154330_secure_full_apartment_deletion.sql](migrations-archive/legacy/20261126154330_secure_full_apartment_deletion.sql) |
| `20261126155152` | `complete_apartment_bundle_cleanup` | [20261126155152_complete_apartment_bundle_cleanup.sql](migrations-archive/legacy/20261126155152_complete_apartment_bundle_cleanup.sql) |
| `20261126155230` | `grant_scoped_apartment_cleanup_permissions` | [20261126155230_grant_scoped_apartment_cleanup_permissions.sql](migrations-archive/legacy/20261126155230_grant_scoped_apartment_cleanup_permissions.sql) |
| `20261126155632` | `grant_scoped_apartment_cleanup_select_permissions` | [20261126155632_grant_scoped_apartment_cleanup_select_permissions.sql](migrations-archive/legacy/20261126155632_grant_scoped_apartment_cleanup_select_permissions.sql) |
| `20261127041039` | `sync_signature_rpc` | [20261127041039_sync_signature_rpc.sql](migrations-archive/legacy/20261127041039_sync_signature_rpc.sql) |
| `20261127131050` | `allow_admin_site_booking_requests` | [20261127131050_allow_admin_site_booking_requests.sql](migrations-archive/legacy/20261127131050_allow_admin_site_booking_requests.sql) |
| `20261127131239` | `public_booking_requests_all_approved_users` | [20261127131239_public_booking_requests_all_approved_users.sql](migrations-archive/legacy/20261127131239_public_booking_requests_all_approved_users.sql) |
| `20261127131621` | `list_public_booking_requests_for_all_approved_users` | [20261127131621_list_public_booking_requests_for_all_approved_users.sql](migrations-archive/legacy/20261127131621_list_public_booking_requests_for_all_approved_users.sql) |
| `20261127134507` | `public_listing_rules_price_range_contract_expiry` | [20261127134507_public_listing_rules_price_range_contract_expiry.sql](migrations-archive/legacy/20261127134507_public_listing_rules_price_range_contract_expiry.sql) |
| `20261127135725` | `allow_overlapping_pending_booking_requests` | [20261127135725_allow_overlapping_pending_booking_requests.sql](migrations-archive/legacy/20261127135725_allow_overlapping_pending_booking_requests.sql) |
| `20261127140730` | `public_booking_email_or_phone` | [20261127140730_public_booking_email_or_phone.sql](migrations-archive/legacy/20261127140730_public_booking_email_or_phone.sql) |
| `20261127141200` | `public_calendar_contract_end_date` | [20261127141200_public_calendar_contract_end_date.sql](migrations-archive/legacy/20261127141200_public_calendar_contract_end_date.sql) |
| `20261127153853` | `increase_public_owner_sites_texts_size_limit` | [20261127153853_increase_public_owner_sites_texts_size_limit.sql](migrations-archive/legacy/20261127153853_increase_public_owner_sites_texts_size_limit.sql) |
| `20261127222356` | `fix_public_booking_rate_limit` | [20261127222356_fix_public_booking_rate_limit.sql](migrations-archive/legacy/20261127222356_fix_public_booking_rate_limit.sql) |
| `20261127222411` | `mark_public_booking_rate_limit_response` | [20261127222411_mark_public_booking_rate_limit_response.sql](migrations-archive/legacy/20261127222411_mark_public_booking_rate_limit_response.sql) |
| `20261127231956` | `add_secure_guest_review_tokens` | [20261127231956_add_secure_guest_review_tokens.sql](migrations-archive/legacy/20261127231956_add_secure_guest_review_tokens.sql) |
| `20261127233135` | `secure_guest_review_submission` | [20261127233135_secure_guest_review_submission.sql](migrations-archive/legacy/20261127233135_secure_guest_review_submission.sql) |
| `20261127233243` | `default_guest_reviews_pending_moderation` | [20261127233243_default_guest_reviews_pending_moderation.sql](migrations-archive/legacy/20261127233243_default_guest_reviews_pending_moderation.sql) |
| `20261127234949` | `saas_foundation_and_security_hardening` | [20261127234949_saas_foundation_and_security_hardening.sql](migrations-archive/legacy/20261127234949_saas_foundation_and_security_hardening.sql) |
| `20261127235027` | `saas_policy_and_index_tuning` | [20261127235027_saas_policy_and_index_tuning.sql](migrations-archive/legacy/20261127235027_saas_policy_and_index_tuning.sql) |
| `20261127235117` | `secure_public_listing_view` | [20261127235117_secure_public_listing_view.sql](migrations-archive/legacy/20261127235117_secure_public_listing_view.sql) |
| `20261127235135` | `grant_public_view_minimal_columns` | [20261127235135_grant_public_view_minimal_columns.sql](migrations-archive/legacy/20261127235135_grant_public_view_minimal_columns.sql) |
| `20261127235209` | `explicitly_deny_client_guest_review_tokens` | [20261127235209_explicitly_deny_client_guest_review_tokens.sql](migrations-archive/legacy/20261127235209_explicitly_deny_client_guest_review_tokens.sql) |
| `20261127235630` | `tighten_saas_grants_and_owner_portal_rate_limit` | [20261127235630_tighten_saas_grants_and_owner_portal_rate_limit.sql](migrations-archive/legacy/20261127235630_tighten_saas_grants_and_owner_portal_rate_limit.sql) |
| `20261128000509` | `add_reversible_account_pause` | [20261128000509_add_reversible_account_pause.sql](migrations-archive/legacy/20261128000509_add_reversible_account_pause.sql) |
| `20261128000540` | `prevent_client_profile_deletion` | [20261128000540_prevent_client_profile_deletion.sql](migrations-archive/legacy/20261128000540_prevent_client_profile_deletion.sql) |
| `20261129224033` | `20261130100000_secure_public_listings_view` | [20261129224033_20261130100000_secure_public_listings_view.sql](migrations-archive/legacy/20261129224033_20261130100000_secure_public_listings_view.sql) |
| `20261130005707` | `harden_privileged_functions_and_enable_owner_self_service` | [20261130005707_harden_privileged_functions_and_enable_owner_self_service.sql](migrations-archive/legacy/20261130005707_harden_privileged_functions_and_enable_owner_self_service.sql) |
| `20261130010056` | `disable_owner_portal_for_paused_accounts` | [20261130010056_disable_owner_portal_for_paused_accounts.sql](migrations-archive/legacy/20261130010056_disable_owner_portal_for_paused_accounts.sql) |
| `20261130010458` | `hide_public_sites_for_paused_accounts` | [20261130010458_hide_public_sites_for_paused_accounts.sql](migrations-archive/legacy/20261130010458_hide_public_sites_for_paused_accounts.sql) |
| `20261130010537` | `hide_public_availability_for_paused_accounts` | [20261130010537_hide_public_availability_for_paused_accounts.sql](migrations-archive/legacy/20261130010537_hide_public_availability_for_paused_accounts.sql) |
| `20261130010614` | `grant_private_schema_access_to_service_role` | [20261130010614_grant_private_schema_access_to_service_role.sql](migrations-archive/legacy/20261130010614_grant_private_schema_access_to_service_role.sql) |
| `20261130010824` | `allow_admin_read_saas_subscriptions_and_usage` | [20261130010824_allow_admin_read_saas_subscriptions_and_usage.sql](migrations-archive/legacy/20261130010824_allow_admin_read_saas_subscriptions_and_usage.sql) |
| `20261130020838` | `consolidate_saas_read_policies` | [20261130020838_consolidate_saas_read_policies.sql](migrations-archive/legacy/20261130020838_consolidate_saas_read_policies.sql) |
| `20261130034132` | `gate_owner_management_for_paused_accounts` | [20261130034132_gate_owner_management_for_paused_accounts.sql](migrations-archive/legacy/20261130034132_gate_owner_management_for_paused_accounts.sql) |
| `20261130141436` | `harden_public_availability_and_paused_owner_access` | [20261130141436_harden_public_availability_and_paused_owner_access.sql](migrations-archive/legacy/20261130141436_harden_public_availability_and_paused_owner_access.sql) |
| `20261130142418` | `add_voice_assistant_rate_limits` | [20261130142418_add_voice_assistant_rate_limits.sql](migrations-archive/legacy/20261130142418_add_voice_assistant_rate_limits.sql) |
| `20261130142942` | `remove_unused_legacy_site_images_upload_policy` | [20261130142942_remove_unused_legacy_site_images_upload_policy.sql](migrations-archive/legacy/20261130142942_remove_unused_legacy_site_images_upload_policy.sql) |
| `20261130144003` | `add_service_role_voice_rate_limit_rpc` | [20261130144003_add_service_role_voice_rate_limit_rpc.sql](migrations-archive/legacy/20261130144003_add_service_role_voice_rate_limit_rpc.sql) |
| `20261130144128` | `remove_public_voice_rate_limit_rpc` | [20261130144128_remove_public_voice_rate_limit_rpc.sql](migrations-archive/legacy/20261130144128_remove_public_voice_rate_limit_rpc.sql) |


## Migration au nom atypique

Le fichier `20261129224033_20261130100000_secure_public_listings_view.sql` conserve le préfixe de version `20261129224033`, tandis que le reste du nom contient une autre date. La version effective est celle du préfixe, soit `20261129224033`.

Ne pas renommer ce fichier : il est déjà appliqué et son identifiant doit rester cohérent avec l'historique de production.

## Reconstruction d'une base vide

Les 58 migrations historiques ont été récupérées depuis la base après leur application. Elles ne constituent pas encore une séquence de reconstruction depuis zéro, car plusieurs tables métier existaient avant la première migration. Ne pas exporter le schéma actuel comme migration initiale puis rejouer les 58 migrations : le dump contiendrait déjà leurs effets et les migrations risqueraient de créer ou modifier deux fois les mêmes objets.

La stratégie de baseline doit être validée avant toute modification : reconstruire le schéma pré-migration exact et rejouer les 58 migrations, ou créer une baseline consolidée du schéma actuel, archiver les 58 migrations historiques hors du dossier actif et marquer la baseline comme appliquée en production sans exécution. Dans les deux cas, effectuer un test complet dans le conteneur PostgreSQL Supabase 17.12 avant de déclarer la reconstruction fiable.


## Migrations actives après la baseline

La baseline `20261130150000` est suivie de vingt-trois migrations correctives actives, enregistrées en production :

- `20261202082355_owner_portal_commission_mode.sql`
- `20261202093114_restrict_anon_admin_predicate_and_public_booking_cors.sql`
- `20261202094758_owner_portal_missing_totals_and_status_filter.sql`
- `20261202102652_guest_review_rate_limit_and_rpc_permissions.sql`
- `20261202103454_owner_portal_rpc_anon_only.sql`
- `20261202121712_restrict_public_default_privileges.sql`
- `20261202195741_optional_totp_mfa_rls_guard.sql`
- `20261202212145_mfa_guard_sensitive_rpcs_and_edge_functions.sql`
- `20261202213407_mfa_guard_private_storage_objects.sql`
- `20261202214557_mfa_guard_saas_plan_administration.sql`
- `20261202215244_fix_public_booking_quota_on_rejected_requests.sql`
- `20261202220543_harden_booking_jsonb_and_bound_calendar_sync.sql`
- `20261202220829_schedule_batched_calendar_sync.sql`
- `20261202220930_guard_public_booking_decision_json_dates.sql`
- `20261202221406_seed_sync_revision_counters.sql`
- `20261202221605_restrict_sync_helper_function_execution.sql`
- `20261202222849_harden_owner_portal_reviews_public_data_and_calendar_sync.sql`
- `20261202223619_use_public_apikey_with_dedicated_calendar_cron_secret.sql`

La migration `20261202222849` rétablit aussi le trigger `on_auth_user_created` si nécessaire lors d'un rejeu complet de la chaîne. Elle provisionne le secret dédié `cron_sync_calendars_secret` dans Vault et le job `sync-calendars-hourly`. La migration suivante ajoute l'en-tête de clé publique de passerelle sans réintroduire de secret de projet dans l'authentification du cron.
- `20261202224347_require_verified_completed_booking_for_guest_reviews.sql`
- `20261202224843_remove_legacy_calendar_cron_project_secret.sql`

- `20261202225555_make_public_views_security_invoker.sql`
- `20261202225700_project_public_views_through_invoker_functions.sql`

- `20261202225845_move_sync_signature_definer_into_private_schema.sql`
