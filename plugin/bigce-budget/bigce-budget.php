<?php
/**
 * Plugin Name: BIG CE • Mon budget Premium
 * Description: Tickets de caisse, budget en F CFP, fidélité et lecteur de codes pour les membres Premium.
 * Version: 1.0.3
 * Requires at least: 6.3
 * Requires PHP: 8.0
 * Author: BIG CE
 * License: GPL-2.0-or-later
 * Text Domain: bigce-budget
 */
namespace BigCE\Budget;
defined('ABSPATH') || exit;

const VERSION = '1.0.3';
const SETTINGS = 'bigce_budget_settings';
const SHORTCODE = 'bigce_budget';
const ROLE = 'bigce_premium';
const PAGE = 'bigce_budget_page';
const SCHEMA = '1.0';
const NS = 'bigce-budget/v1';
const ROOT = __DIR__;
require_once ROOT . '/includes/directory.php';
require_once ROOT . '/includes/storage.php';
require_once ROOT . '/includes/api.php';
require_once ROOT . '/includes/admin.php';

function categories(): array {
    return ['groceries'=>'Courses', 'food'=>'Restaurants', 'transport'=>'Transport', 'home'=>'Maison',
        'health'=>'Santé', 'leisure'=>'Loisirs', 'shopping'=>'Shopping', 'other'=>'Autres'];
}

function defaults(): array {
    return [
        // Mode test actif par défaut : seuls les administrateurs et les comptes testeurs ouvrent l'app.
        'role'=>ROLE, 'points'=>10, 'mode'=>'review', 'standalone'=>0, 'codes'=>1, 'banners'=>[],
        'test'=>1, 'testers'=>'',
        'title'=>'Mon budget', 'cta'=>'Scanner un ticket', 'welcome'=>'',
        'empty'=>'Scanne ton premier ticket pour suivre tes dépenses et tes économies.',
        'tip'=>'Pose le ticket à plat. Cadre le nom du magasin, la date et le total, sans couper les bords.',
        'locked'=>'Connecte-toi avec ton compte Premium pour retrouver tes tickets et tes points.',
        'join'=>'', 'points_text'=>'Chaque ticket scanné chez un partenaire BIG CE peut te rapporter des points. Les achats hors réseau restent dans ton budget.',
    ];
}

function settings(): array {
    $s = wp_parse_args(get_option(SETTINGS, []), defaults());
    // Version 1.0.0 saved full=1 even for users who had never chosen a layout.
    // Only a new, explicit standalone selection may replace the theme template.
    unset($s['full']);
    return $s;
}
function today(): string { return wp_date('Y-m-d', null, new \DateTimeZone('Pacific/Tahiti')); }

/** Identifiants ou e-mails des comptes testeurs, en minuscules. */
function testers(?string $list = null): array {
    $list = $list ?? (string) settings()['testers'];
    return array_slice(array_values(array_unique(array_filter(array_map('strtolower', preg_split('/[\s,;]+/', $list) ?: [])))), 0, 50);
}
function test_mode(): bool { return !empty(settings()['test']); }

function premium(): bool {
    if (!is_user_logged_in()) return false;
    if (current_user_can('manage_options')) return true;
    $user = wp_get_current_user();
    if (test_mode()) {
        // En mode test, l'abonnement ne suffit pas : seul un compte testeur nommé entre.
        $list = testers();
        return in_array(strtolower($user->user_login), $list, true) || in_array(strtolower($user->user_email), $list, true);
    }
    $allowed = in_array(settings()['role'], (array)$user->roles, true);
    return (bool) apply_filters('bigce_budget_is_premium', $allowed, $user->ID, $user);
}

function activate($network_wide = false): void {
    if ($network_wide && is_multisite()) wp_die('Active Mon budget séparément sur chaque site.');
    if (!install_storage()) wp_die('Impossible de préparer la table des tickets ou les contrôles de doublons. Vérifie les droits de la base de données avant de réactiver Mon budget.');
    add_role(ROLE, 'BIG CE Premium', ['read'=>true]);
    if (!get_role(ROLE)) wp_die('Impossible de créer le rôle BIG CE Premium. Vérifie les droits de la base de données.');
    $existing = absint(get_option(PAGE));
    if (!$existing || !get_post($existing)) {
        $id = wp_insert_post([
            'post_title'=>'Mon budget BIG CE', 'post_name'=>'mon-budget-premium',
            'post_type'=>'page', 'post_status'=>'draft', 'comment_status'=>'closed',
            'post_content'=>'<!-- wp:shortcode -->['.SHORTCODE.']<!-- /wp:shortcode -->',
        ], true);
        if (is_wp_error($id) || !$id) wp_die('Impossible de créer le brouillon Mon budget BIG CE. Vérifie les droits de création des pages.');
        update_option(PAGE, $id, true);
    }
    // Petites valeurs lues à chaque page : autoload évite une requête SQL par visite.
    if (function_exists('wp_set_option_autoload_values')) wp_set_option_autoload_values([PAGE=>true, 'bigce_budget_schema'=>true]);
}
register_activation_hook(__FILE__, __NAMESPACE__.'\\activate');
// Réparation du schéma réservée à l'administration : un échec ne doit pas relancer dbDelta à chaque visite du site.
add_action('admin_init', static function() {
    if (get_option('bigce_budget_schema') !== SCHEMA && current_user_can('activate_plugins') && !install_storage()) {
        add_action('admin_notices', static function() {
            if (current_user_can('manage_options')) echo '<div class="notice notice-error"><p>Mon budget est indisponible. Vérifie les droits et les index de la table des tickets, puis réactive l’extension.</p></div>';
        });
    }
});
add_action('rest_api_init', __NAMESPACE__.'\\routes');
add_action('init', static function() {
    add_shortcode(SHORTCODE, __NAMESPACE__.'\\render_app');
    wp_register_script('bce-budget-icons', plugins_url('assets/icons.js', __FILE__), [], VERSION, true);
    wp_register_script('bce-budget-parse', plugins_url('assets/parse.js', __FILE__), [], VERSION, true);
    wp_register_script('bce-budget-reader', plugins_url('assets/reader.js', __FILE__), [], VERSION, true);
    wp_register_script('bce-budget', plugins_url('assets/app.js', __FILE__), ['bce-budget-icons','bce-budget-parse','bce-budget-reader'], VERSION, true);
});
function own_page(): bool {
    $id = (int)get_option(PAGE);
    return $id && is_page($id) && has_shortcode((string)get_post_field('post_content', $id), SHORTCODE);
}
add_action('template_redirect', static function() {
    if (is_singular() && (own_page() || has_shortcode((string)get_post_field('post_content',get_queried_object_id()), SHORTCODE))) {
        if (!defined('DONOTCACHEPAGE')) define('DONOTCACHEPAGE', true);
        nocache_headers();
    }
});
add_filter('template_include', static function($template) {
    return own_page() && settings()['standalone'] ? ROOT.'/includes/page.php' : $template;
}, 99);

function render_app(): string {
    $s = settings();
    if (!premium()) {
        // Écran simple qui hérite des polices du thème. Le menu du site reste le lien de retour.
        $html = '<section class="bce-locked" style="max-width:520px;padding:32px;margin:32px auto;background:#fff;border-radius:26px;box-shadow:0 26px 50px -34px rgba(6,34,89,.55);color:#0C2350;line-height:1.5"><strong style="display:inline-block;padding:4px 12px;border-radius:999px;background:#FFC72C;color:#0C2350;font-size:12px;letter-spacing:.06em">BIG CE · PREMIUM</strong><h2 style="margin:14px 0 8px">'.esc_html($s['title']).'</h2>';
        if (!is_user_logged_in()) {
            $html .= '<p>'.esc_html($s['locked']).'</p><p style="margin:20px 0 0"><a style="display:inline-block;padding:12px 24px;border-radius:999px;background:#0C2350;color:#fff;font-weight:800;text-decoration:none" href="'.esc_url(wp_login_url(get_permalink())).'">Se connecter</a></p>';
        } elseif ($s['test']) {
            $html .= '<p>Mon budget arrive bientôt pour les membres Premium.</p>';
        } else {
            $html .= '<p>Cet espace est réservé aux membres Premium.</p>';
        }
        if ($s['join']) $html .= '<p><a style="color:#0B3C8C;font-weight:700" href="'.esc_url($s['join']).'">Découvrir BIG CE Premium</a></p>';
        if ($s['standalone'] && own_page()) $html .= '<p><a href="'.esc_url(home_url('/')).'">Retour au site</a></p>';
        return $html.'</section>';
    }
    $display = wp_get_current_user();
    $banners = [];
    foreach ($s['banners'] as $b) {
        if (empty($b['active']) || ($b['start'] && $b['start']>today()) || ($b['end'] && $b['end']<today())) continue;
        $img = wp_get_attachment_image_url((int)$b['image'],'large');
        if ($img) $banners[] = ['image'=>$img,'alt'=>$b['alt'],'url'=>$b['url']];
    }
    wp_enqueue_script('bce-budget');
    // Le bouton d'aide flottant du thème BIG CE remonte au-dessus de la barre de Mon budget.
    wp_register_style('bce-budget-site', false, [], VERSION);
    wp_enqueue_style('bce-budget-site');
    wp_add_inline_style('bce-budget-site', 'body:has([data-bce-budget]) .aide{bottom:calc(96px + env(safe-area-inset-bottom,0px))}body:has([data-bce-budget]) .aide-panel{bottom:calc(162px + env(safe-area-inset-bottom,0px));max-height:calc(100dvh - 190px)}');
    $logo = get_theme_file_path('assets/img/logo-bigce.webp');
    $copy = array_intersect_key($s, array_flip(['title','cta','welcome','empty','tip','points_text']));
    $config = [
        'api'=>rest_url(NS.'/'), 'nonce'=>wp_create_nonce('wp_rest'), 'assets'=>plugins_url('assets/', __FILE__),
        'siteHeader'=>!($s['standalone'] && own_page()), 'test'=>(bool)$s['test'],
        'logo'=>is_readable($logo) ? get_theme_file_uri('assets/img/logo-bigce.webp') : '',
        'v'=>VERSION, 'name'=>$display->first_name ?: $display->display_name, 'home'=>home_url('/'),
        'copy'=>$copy, 'today'=>today(), 'categories'=>categories(), 'points'=>(int)$s['points'],
        'review'=>$s['mode']==='review', 'codes'=>(bool)$s['codes'], 'banners'=>$banners,
    ];
    return '<div data-bce-budget="'.esc_attr(wp_json_encode($config)).'" style="display:block;width:100%;max-width:none"><p>Chargement de ton budget…</p><noscript>Active JavaScript pour accéder à ton budget.</noscript></div>';
}
