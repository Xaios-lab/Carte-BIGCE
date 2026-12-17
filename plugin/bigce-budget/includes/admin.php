<?php
namespace BigCE\Budget;
defined('ABSPATH') || exit;

add_action('admin_menu', static function() {
    add_menu_page('Mon budget • BIG CE','Budget BIG CE','manage_options','bigce-budget',__NAMESPACE__.'\\admin_screen','dashicons-chart-pie',58);
});
add_action('admin_enqueue_scripts', static function($hook) {
    if ($hook!=='toplevel_page_bigce-budget') return;
    wp_enqueue_style('bce-budget-admin',plugins_url('assets/admin.css',ROOT.'/bigce-budget.php'),[],VERSION);
    if (($_GET['tab']??'')==='banners') {
        wp_enqueue_media();
        wp_enqueue_script('bce-budget-admin',plugins_url('assets/admin.js',ROOT.'/bigce-budget.php'),['media-editor'],VERSION,true);
    }
});
function admin_link(string $tab): string { return admin_url('admin.php?page=bigce-budget&tab='.$tab); }
function text_labels(): array {
    return ['title'=>'Titre principal','welcome'=>'Message sous le titre (facultatif)','cta'=>'Bouton du scanner',
        'empty'=>'Premier ticket', 'tip'=>'Conseil pour la photo','points_text'=>'Explication des points',
        'locked'=>'Écran de connexion', 'join'=>'Lien vers l’abonnement Premium (facultatif)'];
}
function save_admin(string $tab) {
    global $wpdb;
    check_admin_referer('bce_admin_'.$tab);
    $post = wp_unslash($_POST); $s = settings();
    if ($tab==='access') {
        $roles=wp_roles()->roles;
        $role=str_value($post['role']??'');
        if (!isset($roles[$role])) return problem('Rôle inconnu.');
        $s['role']=$role;
        if (!amount($post['points']??null) || (int)$post['points']>10000) return problem('Indique un nombre entier entre 0 et 10 000 points.');
        $s['points']=(int)$post['points'];
        $s['mode']=($post['mode']??'')==='auto'?'auto':'review';
        foreach (['codes','standalone','test'] as $k) $s[$k]=isset($post[$k])?1:0;
        $list=testers(is_string($post['testers']??null)?sanitize_textarea_field($post['testers']):'');
        $s['testers']=implode(', ',array_filter($list,static fn($v)=>is_email($v) || sanitize_user($v,true)===$v));
    } elseif ($tab==='texts') {
        foreach (text_labels() as $key=>$label) {
            $value=str_value($post[$key]??'');
            $s[$key]=$key==='join'?esc_url_raw($value,['https','http']):($value!==''?$value:defaults()[$key]);
        }
    } elseif ($tab==='banners') {
        $banners=[];
        foreach (array_slice((array)($post['ad']??[]),0,20) as $a) {
            if (!is_array($a) || empty($a['image']) || isset($a['remove'])) continue;
            $start=str_value($a['start']??''); $end=str_value($a['end']??'');
            foreach ([$start,$end] as $d) if ($d && (!preg_match('/^(20\d\d)-(\d\d)-(\d\d)$/D',$d,$p) || !checkdate($p[2],$p[3],$p[1]))) return problem('Vérifie les dates de diffusion.');
            if ($start && $end && $start>$end) return problem('La fin précède le début de diffusion.');
            $alt=str_value($a['alt']??''); $url=esc_url_raw(str_value($a['url']??''),['https','http']);
            $image=absint($a['image']);
            if (!$alt || !wp_attachment_is_image($image)) return problem('Choisis une image de la médiathèque et ajoute un texte alternatif.');
            if (!empty($a['url']) && (!$url || !wp_parse_url($url,PHP_URL_HOST))) return problem('Vérifie le lien publicitaire.');
            $banners[]=compact('image','start','end','alt','url')+['active'=>isset($a['active'])];
        }
        $s['banners']=$banners;
    } elseif ($tab==='loyalty') {
        $id=absint($post['receipt']??0);
        $decision=str_value($post['decision']??'');
        if (!in_array($decision,['granted','rejected'],true)) return problem('Décision invalide.');
        $old=str_value($post['previous']??'');
        if (!in_array($old,['pending','granted','rejected'],true)) return problem('Statut invalide.');
        $ok=$wpdb->update(table_name(),['status'=>$decision,'reviewed_at'=>gmdate('Y-m-d H:i:s'),'reviewed_by'=>get_current_user_id()],
            ['id'=>$id,'status'=>$old]);
        return $ok ? 'Décision enregistrée. Le solde du membre est à jour.' : problem('Ticket déjà traité ou supprimé. Vérifie la liste.');
    }
    if (!update_option(SETTINGS,$s,false) && settings() !== $s) return problem('Échec de l’enregistrement. Les réglages doivent être vérifiés.');
    return 'Modifications enregistrées.';
}
function admin_screen(): void {
    if (!current_user_can('manage_options')) wp_die('Accès refusé.');
    $tabs=['access'=>'Démarrage et accès','directory'=>'Partenaires','loyalty'=>'Points','texts'=>'Textes','banners'=>'Bannières'];
    $tab=str_value($_GET['tab']??'access'); if (!isset($tabs[$tab])) $tab='access';
    $notice=null;
    if (isset($_POST['bce_admin']) && $tab!=='directory') $notice=save_admin($tab);
    $s=settings();
    echo '<div class="wrap bce-admin"><h1>BIG CE <span>Mon budget Premium</span></h1><nav class="nav-tab-wrapper">';
    foreach ($tabs as $k=>$label) echo '<a class="nav-tab '.($tab===$k?'nav-tab-active':'').'" href="'.esc_url(admin_link($k)).'">'.esc_html($label).'</a>';
    echo '</nav>';
    if ($s['test']) echo '<div class="notice notice-warning inline"><p><strong>Mode test actif.</strong> Mon budget n’est ouvert qu’aux administrateurs et aux comptes testeurs. Les membres Premium voient « Mon budget arrive bientôt ». Désactive ce mode dans Démarrage et accès le jour de l’ouverture.</p></div>';
    if ($notice) echo '<div class="notice notice-'.(is_wp_error($notice)?'error':'success').'"><p>'.esc_html(is_wp_error($notice)?$notice->get_error_message():$notice).'</p></div>';
    if ($tab==='directory') directory_admin();
    elseif ($tab==='loyalty') loyalty_screen();
    else {
        echo '<form method="post" action="'.esc_url(admin_link($tab)).'"><input type="hidden" name="bce_admin" value="1">';
        wp_nonce_field('bce_admin_'.$tab);
        if ($tab==='access') {
            $id=absint(get_option(PAGE));
            $count=directory_count();
            ?>
            <section class="bcep"><h2>Avant de publier</h2>
            <p>1. Choisis le rôle attribué par ton abonnement Premium. Les administrateurs peuvent tester la page.</p>
            <p>2. <a href="<?php echo esc_url(admin_link('directory')); ?>">Relie l’annuaire des partenaires</a> et vérifie les noms imprimés en caisse. <strong><?php echo (int)$count; ?> enseigne(s) active(s).</strong></p>
            <p>3. Exclus la page du cache public, puis teste-la sur mobile en HTTPS. Le shortcode <code>[bigce_budget]</code> fonctionne aussi sur une autre page.</p>
            <?php if ($id && get_post($id)) : ?>
              <p><a class="button" href="<?php echo esc_url(get_edit_post_link($id,'raw')); ?>">Modifier la page</a>
              <a class="button" href="<?php echo esc_url(get_post_status($id)==='publish'?get_permalink($id):get_preview_post_link($id)); ?>" target="_blank" rel="noopener">Voir la page</a>
              État actuel · <?php echo esc_html(get_post_status_object(get_post_status($id))->label); ?></p>
            <?php endif; ?>
            </section>
            <section class="bcep"><h2>Accès et affichage</h2>
            <p><label><input type="checkbox" name="test" <?php checked($s['test']); ?>> <strong>Mode test</strong> · seuls les administrateurs et les comptes testeurs ci-dessous ouvrent Mon budget</label></p>
            <p><label>Comptes testeurs (identifiants ou e-mails, séparés par des virgules)<br>
            <textarea name="testers" rows="2" class="large-text" placeholder="testeur1, prenom@exemple.pf"><?php echo esc_textarea($s['testers']); ?></textarea></label></p>
            <p class="description">En mode test, le rôle Premium ne suffit pas. Décoche ce mode le jour de l’ouverture aux membres.</p>
            <p><label>Rôle Premium <select name="role" required><?php
            if (!isset(wp_roles()->roles[$s['role']])) echo '<option value="" selected disabled>Rôle indisponible. Choisis le rôle Premium.</option>';
            foreach (wp_roles()->roles as $k=>$v) {
                printf('<option value="%s" %s>%s (%s)</option>',esc_attr($k),selected($s['role'],$k,false),esc_html(translate_user_role($v['name'])),esc_html($k));
            } ?></select></label></p>
            <p>Choisis un rôle réservé aux membres payants. Le rôle créé par l’extension n’est attribué automatiquement à personne. Pour un abonnement à échéance, ton développeur peut utiliser le filtre <code>bigce_budget_is_premium</code>.</p>
            <p><label><input type="checkbox" name="standalone" <?php checked($s['standalone']); ?>> Masquer le menu du site sur la page dédiée pour afficher Mon budget en plein écran</label></p>
            <p class="description">Par défaut, la page conserve le menu du thème en haut. Les commandes de Mon budget restent en bas de l’écran.</p>
            <p><label><input type="checkbox" name="codes" <?php checked($s['codes']); ?>> Afficher le lecteur de QR et de codes-barres</label></p></section>
            <section class="bcep"><h2>Fidélité</h2>
            <p><label>Points par nouveau ticket partenaire <input name="points" type="number" min="0" max="10000" required value="<?php echo (int)$s['points']; ?>"></label> (0 pour suspendre les attributions)</p>
            <p><label><input type="radio" name="mode" value="review" <?php checked($s['mode'],'review'); ?>> Valider les points dans l’onglet Points avant de les créditer</label></p>
            <p><label><input type="radio" name="mode" value="auto" <?php checked($s['mode'],'auto'); ?>> Crédit immédiat si le ticket a une référence, sinon validation manuelle</label></p>
            <p>Le membre peut corriger les données du scan. L’empreinte et la référence limitent les doublons, sans prouver l’achat. Pour des points échangeables, conserve la validation et contrôle le justificatif auprès du membre ou du partenaire.</p>
            <p>Les saisies manuelles et les avoirs ne donnent aucun point. La suppression d’un ticket retire ses points. Les changements de barème s’appliquent aux nouveaux tickets.</p></section>
            <?php
        } elseif ($tab==='texts') {
            echo '<section class="bcep"><h2>Personnaliser la page</h2><p>Les champs vides reprennent le texte d’origine. Utilise du texte simple.</p>';
            foreach (text_labels() as $k=>$label) {
                echo '<p><label><strong>'.esc_html($label).'</strong><br>';
                if (in_array($k,['tip','locked','empty','points_text'],true)) echo '<textarea class="large-text" rows="2" maxlength="450" name="'.$k.'">'.esc_textarea($s[$k]).'</textarea>';
                else echo '<input type="'.($k==='join'?'url':'text').'" maxlength="'.($k==='cta'?28:($k==='title'?48:260)).'" class="large-text" name="'.$k.'" value="'.esc_attr($s[$k]).'">';
                echo '</label></p>';
            }
            echo '</section>';
        } else {
            echo '<section class="bcep"><h2>Publicités dans le tableau de bord</h2><p>Les campagnes actives se relaient à chaque ouverture. Dates incluses, heure de Tahiti. Conseillé · 1 600 × 360 px, titre et logo lisibles sur mobile. L’image entière reste visible.</p></section>';
            $ads=$s['banners'];
            if (count($ads)<20) $ads[]=['image'=>0,'alt'=>'','url'=>'','active'=>true,'start'=>'','end'=>''];
            foreach ($ads as $i=>$a) {
                $n='ad['.(int)$i.']';
                ?>
                <section class="bcep bce-ad"><h3><?php echo $a['image']?'Bannière '.(1+$i):'Nouvelle bannière'; ?></h3>
                <img class="bce-preview" alt="" <?php if ($a['image']) echo 'src="'.esc_url(wp_get_attachment_image_url($a['image'],'medium')).'"'; else echo 'hidden'; ?>>
                <input type="hidden" name="<?php echo $n; ?>[image]" value="<?php echo (int)$a['image']; ?>">
                <p><button type="button" class="button bce-media">Choisir dans la médiathèque</button></p>
                <p><label>Texte alternatif<input type="text" class="large-text" maxlength="160" name="<?php echo $n; ?>[alt]" value="<?php echo esc_attr($a['alt']); ?>"></label></p>
                <p><label>Lien de destination facultatif<input type="url" class="large-text" name="<?php echo $n; ?>[url]" value="<?php echo esc_attr($a['url']); ?>"></label></p>
                <p><label>Du <input type="date" name="<?php echo $n; ?>[start]" value="<?php echo esc_attr($a['start']); ?>"></label>
                <label>au <input type="date" name="<?php echo $n; ?>[end]" value="<?php echo esc_attr($a['end']); ?>"></label></p>
                <label><input type="checkbox" name="<?php echo $n; ?>[active]" <?php checked($a['active']); ?>> Active</label>
                <label><input type="checkbox" name="<?php echo $n; ?>[remove]"> Supprimer cette bannière</label></section>
                <?php
            }
        }
        submit_button('Enregistrer les modifications');
        echo '</form>';
    }
    echo '</div>';
}
function loyalty_screen(): void {
    global $wpdb;
    $states=['pending'=>'En attente','granted'=>'Crédités','rejected'=>'Refusés','duplicate'=>'Doublons'];
    $state=str_value($_GET['state']??'pending'); if (!isset($states[$state])) $state='pending';
    $page=max(1,(int)($_GET['paged']??1));
    $t=table_name();
    $rows=$wpdb->get_results($wpdb->prepare("SELECT id,member,purchased,merchant,partner,reference,ttc,points,reviewed_by FROM $t WHERE status=%s ORDER BY id DESC LIMIT 31 OFFSET %d",$state,($page-1)*30), ARRAY_A);
    $link=admin_link('loyalty');
    echo '<section class="bcep"><h2>Validation des points</h2><p>Les photos restent sur le téléphone. Vérifie l’original ou la référence en caisse avant de valider. Les tickets sans points et hors réseau sont exclus de cette liste.</p>';
    foreach ($states as $k=>$label) echo '<a class="button '.($state===$k?'button-primary':'').'" href="'.esc_url($link.'&state='.$k).'">'.esc_html($label).'</a> ';
    echo '</section><div style="overflow:auto"><table class="widefat striped"><thead><tr><th>Ticket</th><th>Membre</th><th>Partenaire</th><th>Référence</th><th>TTC</th><th>Points</th><th>Décision</th></tr></thead><tbody>';
    if (!$rows) echo '<tr><td colspan="7">Aucun ticket dans cette liste.</td></tr>';
    foreach (array_slice((array)$rows,0,30) as $row) {
        echo '<tr><td>#'.(int)$row['id'].' · '.esc_html($row['purchased']).'</td><td><a href="'.esc_url(get_edit_user_link($row['member'])).'">#'.(int)$row['member'].'</a></td><td>'.esc_html($row['partner']).'<br>'.esc_html($row['merchant']).'</td><td>'.esc_html($row['reference']?:'Absente').'</td><td>'.number_format((int)$row['ttc'],0,',',' ').' F</td><td>'.(int)$row['points'].'</td><td>';
        if ($state!=='duplicate') {
            echo '<form method="post"><input type="hidden" name="bce_admin" value="1"><input type="hidden" name="receipt" value="'.(int)$row['id'].'"><input type="hidden" name="previous" value="'.esc_attr($state).'">';
            wp_nonce_field('bce_admin_loyalty','_wpnonce',false);
            if ($state!=='granted') echo '<button name="decision" value="granted" class="button button-primary">Valider</button> ';
            if ($state!=='rejected') echo '<button name="decision" value="rejected" class="button">'.($state==='granted'?'Retirer':'Refuser').'</button>';
            echo '</form>';
            if ($row['reviewed_by']) echo '<small>Traité par #'.(int)$row['reviewed_by'].'</small>';
        } else echo 'Aucun crédit';
        echo '</td></tr>';
    }
    echo '</tbody></table></div><p>';
    if ($page>1) echo '<a class="button" href="'.esc_url($link.'&state='.$state.'&paged='.($page-1)).'">Précédent</a> ';
    if (count((array)$rows)>30) echo '<a class="button" href="'.esc_url($link.'&state='.$state.'&paged='.($page+1)).'">Suivant</a>';
    echo '</p>';
}
