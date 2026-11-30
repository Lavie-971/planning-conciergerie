# Historique des migrations Supabase

Projet : `planning-conciergerie` (`pezxvjollptmwmadykfk`). État relevé le 30 novembre 2026 après les migrations de sécurisation des RPC propriétaires.

**Total appliqué : 47 migrations. Sources SQL présentes dans GitHub : 10.** Les entrées marquées « source absente » ne doivent pas être recréées sous forme de migrations vides ni rejouées sur la production. Leur SQL doit être reconstitué à partir d'un dump du schéma ou des sauvegardes avant une restauration complète.

| Version appliquée | Nom enregistré dans Supabase | Source GitHub |
|---|---|---|
| `20261124202857` | `make_keepalive_rpc_safe_for_anon` | **source absente** |
| `20261124203003` | `increase_ical_cron_http_timeout` | **source absente** |
| `20261125143359` | `create_public_vacation_listings` | **source absente** |
| `20261125144716` | `create_public_booking_requests` | **source absente** |
| `20261125144738` | `add_public_booking_workflow_functions` | **source absente** |
| `20261125144750` | `add_manager_public_booking_request_list` | **source absente** |
| `20261125144824` | `restrict_public_site_activation_to_admin` | **source absente** |
| `20261125144935` | `protect_public_booking_overlaps` | **source absente** |
| `20261125144944` | `expire_stale_public_booking_requests_in_manager_list` | **source absente** |
| `20261125192746` | `add_public_site_image_uploads` | **source absente** |
| `20261125193553` | `gate_public_booking_requests_on_site_approval` | **source absente** |
| `20261125193718` | `require_site_approval_for_booking_notifications` | **source absente** |
| `20261125200241` | `add_editable_public_site_texts` | **source absente** |
| `20261125215806` | `create_guest_reviews` | **source absente** |
| `20261125233627` | `secure_public_views_with_invoker_rls` | **source absente** |
| `20261125233633` | `restrict_privileged_rpc_execution` | **source absente** |
| `20261125233659` | `grant_minimal_public_columns_and_index_foreign_keys` | **source absente** |
| `20261126104044` | `hardening_grants_and_field_limits` | **source absente** |
| `20261126154330` | `secure_full_apartment_deletion` | **source absente** |
| `20261126155152` | `complete_apartment_bundle_cleanup` | **source absente** |
| `20261126155230` | `grant_scoped_apartment_cleanup_permissions` | **source absente** |
| `20261126155632` | `grant_scoped_apartment_cleanup_select_permissions` | **source absente** |
| `20261127041039` | `sync_signature_rpc` | [présente](migrations/20261127041039_sync_signature_rpc.sql) |
| `20261127131050` | `allow_admin_site_booking_requests` | [présente](migrations/20261127131050_allow_admin_site_booking_requests.sql) |
| `20261127131239` | `public_booking_requests_all_approved_users` | [présente](migrations/20261127131239_public_booking_requests_all_approved_users.sql) |
| `20261127131621` | `list_public_booking_requests_for_all_approved_users` | **source absente** |
| `20261127134507` | `public_listing_rules_price_range_contract_expiry` | [présente](migrations/20261127134507_public_listing_rules_price_range_contract_expiry.sql) |
| `20261127135725` | `allow_overlapping_pending_booking_requests` | [présente](migrations/20261127135725_allow_overlapping_pending_booking_requests.sql) |
| `20261127140730` | `public_booking_email_or_phone` | [présente](migrations/20261127140730_public_booking_email_or_phone.sql) |
| `20261127141200` | `public_calendar_contract_end_date` | [présente](migrations/20261127141200_public_calendar_contract_end_date.sql) |
| `20261127153853` | `increase_public_owner_sites_texts_size_limit` | **source absente** |
| `20261127222356` | `fix_public_booking_rate_limit` | **source absente** |
| `20261127222411` | `mark_public_booking_rate_limit_response` | **source absente** |
| `20261127231956` | `add_secure_guest_review_tokens` | **source absente** |
| `20261127233135` | `secure_guest_review_submission` | **source absente** |
| `20261127233243` | `default_guest_reviews_pending_moderation` | **source absente** |
| `20261127234949` | `saas_foundation_and_security_hardening` | **source absente** |
| `20261127235027` | `saas_policy_and_index_tuning` | **source absente** |
| `20261127235117` | `secure_public_listing_view` | **source absente** |
| `20261127235135` | `grant_public_view_minimal_columns` | **source absente** |
| `20261127235209` | `explicitly_deny_client_guest_review_tokens` | **source absente** |
| `20261127235630` | `tighten_saas_grants_and_owner_portal_rate_limit` | **source absente** |
| `20261128000509` | `add_reversible_account_pause` | **source absente** |
| `20261128000540` | `prevent_client_profile_deletion` | **source absente** |
| `20261129224033` | `20261130100000_secure_public_listings_view` | [présente](migrations/20261129224033_20261130100000_secure_public_listings_view.sql) |
| `20261130005707` | `harden_privileged_functions_and_enable_owner_self_service` | [présente](migrations/20261130005707_harden_privileged_functions_and_enable_owner_self_service.sql) |
| `20261130010056` | `disable_owner_portal_for_paused_accounts` | [présente](migrations/20261130010056_disable_owner_portal_for_paused_accounts.sql) |
