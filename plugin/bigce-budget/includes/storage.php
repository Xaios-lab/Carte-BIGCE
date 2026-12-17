<?php
namespace BigCE\Budget;
defined('ABSPATH') || exit;

function table_name(): string {
    global $wpdb;
    return $wpdb->prefix.'bce_receipts';
}
/** Verify the constraints used to arbitrate simultaneous scans on activation. */
function storage_ready(): bool {
    global $wpdb;
    $t = table_name();
    if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($t))) !== $t) return false;
    $wpdb->query('SELECT member,created,reviewed_at,reviewed_by,'.fields()." FROM $t WHERE 1=0");
    if ($wpdb->last_error) return false;
    $keys = [];
    foreach ((array)$wpdb->get_results("SHOW INDEX FROM $t", ARRAY_A) as $row) {
        if ((int)$row['Non_unique'] === 0) $keys[$row['Key_name']][] = $row['Column_name'];
    }
    foreach (['id','photo_key','image_key','claim_key'] as $column) {
        if (!in_array([$column], $keys, true)) return false;
    }
    return true;
}
function install_storage(): bool {
    global $wpdb;
    require_once ABSPATH.'wp-admin/includes/upgrade.php';
    $t = table_name();
    $charset = $wpdb->get_charset_collate();
    dbDelta("CREATE TABLE $t (
        id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
        member bigint(20) unsigned NOT NULL,
        purchased date NOT NULL,
        hour_local varchar(5) NOT NULL DEFAULT '',
        merchant varchar(120) NOT NULL,
        partner varchar(120) NOT NULL DEFAULT '',
        category varchar(20) NOT NULL,
        ttc bigint(20) NOT NULL,
        ht bigint(20) DEFAULT NULL,
        vat bigint(20) DEFAULT NULL,
        discount_bigce bigint(20) unsigned NOT NULL DEFAULT 0,
        discount_other bigint(20) unsigned NOT NULL DEFAULT 0,
        reference varchar(64) NOT NULL DEFAULT '',
        source varchar(8) NOT NULL,
        photo_key char(64) DEFAULT NULL,
        image_key char(64) DEFAULT NULL,
        claim_key char(64) DEFAULT NULL,
        status varchar(12) NOT NULL DEFAULT 'none',
        points int(10) unsigned NOT NULL DEFAULT 0,
        reviewed_by bigint(20) unsigned DEFAULT NULL,
        reviewed_at datetime DEFAULT NULL,
        created datetime NOT NULL,
        PRIMARY KEY  (id),
        UNIQUE KEY photo_key (photo_key),
        UNIQUE KEY image_key (image_key),
        UNIQUE KEY claim_key (claim_key),
        KEY member_date (member,purchased,id),
        KEY member_status (member,status),
        KEY member_created (member,created),
        KEY review_queue (status,id)
    ) ENGINE=InnoDB $charset;");
    if (!storage_ready()) {
        delete_option('bigce_budget_schema');
        return false;
    }
    update_option('bigce_budget_schema', SCHEMA, true);
    return get_option('bigce_budget_schema') === SCHEMA;
}
function budget_key(): string {
    global $wpdb;
    return $wpdb->prefix.'bce_budget_targets';
}
function erase_member($uid): void {
    global $wpdb;
    $wpdb->delete(table_name(), ['member'=>(int)$uid], ['%d']);
    delete_user_meta((int)$uid, budget_key());
}
add_action('delete_user', __NAMESPACE__.'\\erase_member');
add_action('remove_user_from_blog', static function($uid, $blog) {
    if (is_multisite()) {
        switch_to_blog($blog);
        if (get_option('bigce_budget_schema')) erase_member($uid);
        restore_current_blog();
    }
}, 10, 2);
add_filter('wp_privacy_personal_data_erasers', static function($list) {
    $list['bigce-budget'] = ['eraser_friendly_name'=>'BIG CE • Mon budget', 'callback'=>static function($email) {
        global $wpdb;
        $u = get_user_by('email', $email);
        $had = $u && (get_user_meta($u->ID,budget_key(),true) || $wpdb->get_var($wpdb->prepare('SELECT id FROM '.table_name().' WHERE member=%d LIMIT 1',$u->ID)));
        if ($had) erase_member($u->ID);
        $failed = $had && ($wpdb->get_var($wpdb->prepare('SELECT id FROM '.table_name().' WHERE member=%d LIMIT 1',$u->ID)) || get_user_meta($u->ID,budget_key(),true));
        return ['items_removed'=>$had && !$failed, 'items_retained'=>(bool)$failed, 'messages'=>$failed?['Suppression à vérifier dans Mon budget.']:[], 'done'=>true];
    }];
    return $list;
});
add_filter('wp_privacy_personal_data_exporters', static function($list) {
    $list['bigce-budget'] = ['exporter_friendly_name'=>'BIG CE • Mon budget', 'callback'=>static function($email, $page=1) {
        global $wpdb;
        $data = []; $u=get_user_by('email',$email);
        if (!$u) return ['data'=>[], 'done'=>true];
        $rows=$wpdb->get_results($wpdb->prepare('SELECT '.fields().' FROM '.table_name().' WHERE member=%d ORDER BY id LIMIT 100 OFFSET %d',$u->ID,100*(max(1,(int)$page)-1)), ARRAY_A);
        if ((int)$page===1) {
            $targets = get_user_meta($u->ID,budget_key(),true);
            if ($targets) $rows[]=['id'=>'budgets','objectifs'=>wp_json_encode($targets)];
        }
        foreach ($rows as $row) {
            $props=[];
            foreach ($row as $k=>$v) if ($v!==null) $props[]=['name'=>$k,'value'=>(string)$v];
            $data[]=['group_id'=>'bigce-budget','group_label'=>'BIG CE • Mon budget','item_id'=>'bce-'.$row['id'],'data'=>$props];
        }
        return ['data'=>$data,'done'=>count($rows)<100];
    }];
    return $list;
});
