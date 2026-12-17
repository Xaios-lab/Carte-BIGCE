<?php
namespace BigCE\Budget;
defined('ABSPATH') || exit;

function problem(string $message, int $status=400): \WP_Error {
    return new \WP_Error('bigce_budget_'.$status, $message, ['status'=>$status]);
}
function routes(): void {
    $endpoints = [
        ['GET','/month','month'], ['POST','/target','target'], ['POST','/match','match_partner'],
        ['POST','/tickets','create_ticket'], ['DELETE','/tickets/(?P<id>[1-9][0-9]*)','delete_ticket'],
        ['POST','/tickets/(?P<id>[1-9][0-9]*)/category','change_category'],
    ];
    foreach ($endpoints as [$method,$path,$callback]) {
        register_rest_route(NS, $path, [
            'methods'=>$method,
            'permission_callback'=>static function() {
                return premium() ?: problem('Accès réservé aux comptes Premium. Reconnecte-toi si nécessaire.',403);
            },
            'callback'=>static function($req) use ($callback) {
                if (get_option('bigce_budget_schema') !== SCHEMA) return problem('Le service Mon budget est indisponible.',503);
                if (strlen((string)$req->get_body())>8192) return problem('Requête trop volumineuse.',413);
                $fn = __NAMESPACE__.'\\'.$callback;
                $result = $fn($req);
                if (is_wp_error($result)) return $result;
                $response = rest_ensure_response($result);
                $response->header('Cache-Control','private, no-store, max-age=0');
                return $response;
            },
        ]);
    }
}
function fields(): string {
    return 'id,purchased AS date,hour_local AS time,merchant,partner,category,ttc,ht,vat,discount_bigce,discount_other,reference,source,status,points';
}
function ticket_types(array $row): array {
    foreach (['id','ttc','ht','vat','discount_bigce','discount_other','points'] as $key) {
        if (isset($row[$key])) $row[$key] = (int)$row[$key];
    }
    return $row;
}
function str_value($value): string {
    return is_string($value) ? trim(sanitize_text_field($value)) : '';
}
function valid_period(string $date): bool {
    return (bool) preg_match('/^20[0-9]{2}-(?:0[1-9]|1[012])$/D',$date);
}
function amount($value, bool $signed=false): bool {
    return (is_int($value) || (is_string($value) && preg_match('/^-?[0-9]{1,9}$/D',$value)))
        && $value>=($signed?-999999999:0) && $value<=999999999;
}
function month($r) {
    global $wpdb;
    $uid = get_current_user_id();
    $m = str_value($r['month'] ?? substr(today(),0,7));
    if (!valid_period($m)) return problem('Mois invalide.');
    $t = table_name();
    $start = $m.'-01';
    $end = (new \DateTimeImmutable($start))->modify('+1 month')->format('Y-m-d');
    $base = " FROM $t WHERE member=%d AND purchased>=%s AND purchased<%s";
    $values = [$uid,$start,$end];
    $summary = $wpdb->get_row($wpdb->prepare("SELECT COUNT(*) AS count, SUM(ttc) AS ttc,
        SUM(discount_bigce) AS discount_bigce, SUM(discount_other) AS discount_other,
        SUM(CASE WHEN status='granted' THEN points ELSE 0 END) AS points,
        SUM(CASE WHEN status='pending' THEN points ELSE 0 END) AS pending".$base,$values), ARRAY_A);
    if (!$summary) return problem('Le tableau de bord est indisponible.',503);
    $summary = array_map('intval',$summary);
    $sums = $wpdb->get_results($wpdb->prepare("SELECT category,SUM(ttc) AS amount, COUNT(*) AS qty".$base.' GROUP BY category ORDER BY amount DESC',$values),ARRAY_A);
    if ($wpdb->last_error) return problem('La répartition des dépenses est indisponible.',503);
    $totals = $wpdb->get_row($wpdb->prepare("SELECT
        SUM(CASE WHEN status='granted' THEN points ELSE 0 END) AS balance,
        SUM(CASE WHEN status='pending' THEN points ELSE 0 END) AS pending
        FROM $t WHERE member=%d AND status IN ('granted','pending')",$uid),ARRAY_A);
    if (!$totals) return problem('Le solde des points est indisponible.',503);
    $category = str_value($r['category'] ?? '');
    $search = str_value($r['q'] ?? '');
    if (isset(categories()[$category])) {
        $base.=' AND category=%s'; $values[]=$category;
    }
    if ($search !== '') {
        $base.=' AND merchant LIKE %s'; $values[]='%'.$wpdb->esc_like($search).'%';
    }
    if (($r['filter'] ?? '')==='points') $base.=" AND status IN ('pending','granted','rejected','duplicate')";
    if (($r['filter'] ?? '')==='savings') $base.=' AND (discount_bigce>0 OR discount_other>0)';
    $total = (int)$wpdb->get_var($wpdb->prepare('SELECT COUNT(*)'.$base,$values));
    if ($wpdb->last_error) return problem('La liste des tickets est indisponible.',503);
    $size = 25;
    $page = min(max(1,(int)($r['page'] ?? 1)),max(1,(int)ceil($total/$size)));
    $values[]=($page-1)*$size;
    $rows = $wpdb->get_results($wpdb->prepare('SELECT '.fields().$base.' ORDER BY purchased DESC,hour_local DESC,id DESC LIMIT 25 OFFSET %d',$values),ARRAY_A);
    if ($wpdb->last_error) return problem('La liste des tickets est indisponible.',503);
    $goals = (array) get_user_meta($uid,budget_key(),true);
    $breakdown = [];
    foreach ((array)$sums as $s) $breakdown[$s['category']]=['amount'=>(int)$s['amount'],'count'=>(int)$s['qty']];
    return [
        'month'=>$m, 'summary'=>$summary,'balance'=>(int)($totals['balance']??0),'pending'=>(int)($totals['pending']??0),
        'budget'=>(int)($goals[$m]??$goals['default']??0), 'breakdown'=>$breakdown,
        'items'=>array_map(__NAMESPACE__.'\\ticket_types',(array)$rows), 'page'=>$page, 'size'=>$size, 'total'=>$total,
    ];
}
function target($r) {
    $m = str_value($r['month']);
    if (!valid_period($m) || !amount($r['budget'])) return problem('Budget ou mois invalide.');
    $uid = get_current_user_id();
    $goals = get_user_meta($uid,budget_key(),true);
    $goals = is_array($goals) ? $goals : [];
    $goals[$m] = (int)$r['budget'];
    if ($r['repeat']===true) $goals['default'] = $goals[$m];
    update_user_meta($uid,budget_key(),$goals);
    if (get_user_meta($uid,budget_key(),true)!==$goals) return problem('Impossible d’enregistrer ton budget.',500);
    return ['budget'=>$goals[$m]];
}
function match_partner($r) {
    $name = str_value($r['merchant']);
    $p = $name && strlen($name)<=480 ? directory_match($name) : null;
    return ['partner'=>$p ? ['name'=>$p['name'],'category'=>$p['category']] : null];
}
function create_ticket($r) {
    global $wpdb;
    $merchant = str_value($r['merchant']);
    $date = str_value($r['date']);
    $time = str_value($r['time'] ?? '');
    $reference = str_value($r['reference'] ?? '');
    $category = str_value($r['category']);
    $hash = str_value($r['hash'] ?? '');
    $length = static function($s){return function_exists('mb_strlen')?mb_strlen($s):preg_match_all('/./us',$s);};
    if ($merchant==='' || $length($merchant)>120 || $length($reference)>64) return problem('Vérifie l’enseigne et la référence du ticket.');
    if (!preg_match('/^(20\d\d)-(\d\d)-(\d\d)$/D',$date,$parts) || !checkdate((int)$parts[2],(int)$parts[3],(int)$parts[1]) || $date>today()) return problem('Indique une date valide, au plus tard aujourd’hui à Tahiti.');
    if ($time!=='' && !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$time)) return problem('Heure invalide.');
    if (!isset(categories()[$category])) return problem('Choisis une catégorie.');
    if ($hash!=='' && !preg_match('/^[0-9a-f]{64}$/D',$hash)) return problem('Empreinte de photo invalide.');
    $ttc = $r['ttc']; $ht = $r['ht']; $vat = $r['vat'];
    $d1 = $r['discount_bigce'] ?? 0; $d2 = $r['discount_other'] ?? 0;
    if (!amount($ttc,true) || !(int)$ttc || !amount($d1) || !amount($d2) || ($ht!==null && !amount($ht,true)) || ($vat!==null && !amount($vat,true))) return problem('Utilise des francs entiers et un total TTC différent de zéro.');
    if ($ht!==null && $vat!==null && abs((int)$ht+(int)$vat-(int)$ttc)>2) return problem('Le HT et la TVA ne correspondent pas au TTC. Corrige ou efface les montants incertains.');
    $partner = directory_match($merchant);
    $t=table_name(); $uid=get_current_user_id();
    if ((int)$wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $t WHERE member=%d AND created>=%s",$uid,gmdate('Y-m-d H:i:s',time()-60)))>=30) return problem('Trop de tickets à la suite. Réessaie dans une minute.',429);
    // Plafonds sur 24 heures glissantes : un compte ne peut ni gonfler la base ni inonder la file de validation.
    $day = gmdate('Y-m-d H:i:s',time()-DAY_IN_SECONDS);
    $daily = $wpdb->get_row($wpdb->prepare("SELECT COUNT(*) AS total, SUM(status IN ('pending','granted')) AS rewarded FROM $t WHERE member=%d AND created>=%s",$uid,$day),ARRAY_A);
    if ((int)($daily['total']??0) >= (int)apply_filters('bigce_budget_daily_tickets',100)) return problem('Limite quotidienne de tickets atteinte. Réessaie demain.',429);
    $s = settings();
    $rewardable = (int)($daily['rewarded']??0) < (int)apply_filters('bigce_budget_daily_point_tickets',5);
    $eligible = $partner && $hash!=='' && (int)$ttc>0 && $s['points']>0 && $rewardable;
    $key = static fn($v)=>hash_hmac('sha256',$v,wp_salt('auth'));
    $ref = strtoupper((string)preg_replace('/[^a-z0-9]/i','',remove_accents($reference)));
    $row = [
        'member'=>$uid, 'purchased'=>$date, 'hour_local'=>$time, 'merchant'=>$merchant, 'partner'=>$partner['name']??'',
        'category'=>$category, 'ttc'=>(int)$ttc, 'ht'=>$ht!==null?(int)$ht:null, 'vat'=>$vat!==null?(int)$vat:null,
        'discount_bigce'=>(int)$d1,'discount_other'=>(int)$d2,'reference'=>$reference, 'source'=>$hash!==''?'scan':'manual',
        'photo_key'=>$hash!=='' ? $key("member|$uid|$hash") : null,
        'image_key'=>$eligible ? $key('scan|'.$hash) : null,
        'claim_key'=>$eligible && $ref!=='' ? $key(implode('|',['ticket',$partner['key'],$date,$ref])) : null,
        'status'=>$eligible ? ($s['mode']==='auto' && $ref!=='' ? 'granted':'pending') : 'none',
        'points'=>$eligible?(int)$s['points']:0, 'created'=>gmdate('Y-m-d H:i:s')
    ];
    // Unique constraints decide competing claims atomically. No raw OCR text or image is stored.
    $prev=$wpdb->suppress_errors(true);
    try {
        $saved=$wpdb->insert($t,$row);
        if (!$saved && $hash!=='') {
            if ($wpdb->get_var($wpdb->prepare("SELECT id FROM $t WHERE photo_key=%s",$row['photo_key']))) {
                return problem('Tu as déjà enregistré cette photo. Retrouve-la dans tes tickets.',409);
            }
            if ($eligible) {
                // A photo and its entered reference can collide with two different accounts.
                $prior=$wpdb->get_col($wpdb->prepare("SELECT member FROM $t WHERE image_key=%s OR claim_key=%s",$row['image_key'],$row['claim_key']??''));
                if (in_array($uid,array_map('intval',$prior),true)) return problem('Cette référence est déjà enregistrée pour ce partenaire à cette date.',409);
                if ($prior) {
                    $row['claim_key']=$row['image_key']=null;
                    $row['status']='duplicate'; $row['points']=0;
                    $saved=$wpdb->insert($t,$row);
                }
            }
        }
        if (!$saved) return problem('Enregistrement impossible. Réessaie dans un instant.',500);
        $id=(int)$wpdb->insert_id;
    } finally { $wpdb->suppress_errors($prev); }
    $ticket=$wpdb->get_row($wpdb->prepare('SELECT '.fields()." FROM $t WHERE id=%d AND member=%d",$id,$uid),ARRAY_A);
    if (!$ticket) return problem('Recharge le tableau de bord pour vérifier le ticket.',500);
    return ['ticket'=>ticket_types($ticket)];
}
function delete_ticket($r) {
    global $wpdb;
    $ok=$wpdb->delete(table_name(),['member'=>get_current_user_id(),'id'=>(int)$r->get_url_params()['id']],['%d','%d']);
    return $ok ? ['removed'=>true] : problem('Ce ticket est introuvable.',404);
}
function change_category($r) {
    global $wpdb;
    $id=(int)$r->get_url_params()['id']; $uid=get_current_user_id();
    $c=str_value($r['category']);
    if (!isset(categories()[$c])) return problem('Catégorie inconnue.');
    $t=table_name();
    if (!$wpdb->get_var($wpdb->prepare("SELECT id FROM $t WHERE id=%d AND member=%d",$id,$uid))) return problem('Ce ticket est introuvable.',404);
    $ok=$wpdb->update($t,['category'=>$c],['member'=>$uid,'id'=>$id]);
    return $ok===false ? problem('Modification impossible.',500) : ['category'=>$c];
}
