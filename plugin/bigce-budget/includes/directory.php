<?php
namespace BigCE\Budget;

defined('ABSPATH') || exit;

/**
 * Match complete labels only. In particular, "ACE" is not a substring
 * search, a generic legal-suffix filter, or an OCR/fuzzy substitution.
 */
function directory_normalize(string $label): string {
    $label = html_entity_decode($label, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $label = strtr($label, [
        'ā'=>'a', 'ē'=>'e', 'ī'=>'i', 'ō'=>'o', 'ū'=>'u',
        'Ā'=>'A', 'Ē'=>'E', 'Ī'=>'I', 'Ō'=>'O', 'Ū'=>'U',
        'œ'=>'oe', 'Œ'=>'OE', 'æ'=>'ae', 'Æ'=>'AE',
    ]);
    $label = preg_replace('/[\x{0027}’‘ʻʼʽꞌ\p{M}]/u', '', $label);
    $label = strtoupper(remove_accents((string) $label, 'fr_FR'));
    $label = trim((string) preg_replace('/[^\p{L}\p{N}]+/u', ' ', $label));
    $compact = str_replace(' ', '', $label);
    return preg_match('/^.{3,}$/uD', $compact) && preg_match('/\p{L}/u', $compact) ? $label : '';
}

function directory_config(): array {
    $saved = get_option('bigce_budget_directory', null);
    if (!is_array($saved)) {
        // Sur big-ce.pf, les fiches publiées du type « partenaire » forment l'annuaire actif.
        $saved = ['source' => post_type_exists('partenaire') ? 'partenaire' : '', 'csv' => ''];
    }
    return [
        'source' => (string) ($saved['source'] ?? ''),
        'csv'    => (string) ($saved['csv'] ?? ''),
    ];
}

/**
 * Catégorie de budget déduite des rubriques du site (taxonomie « categorie » des partenaires).
 * La première règle contenue dans le slug l'emporte. Les sous-rubriques passent avant les rubriques.
 */
function directory_term_rules(): array {
    return (array) apply_filters('bigce_budget_term_categories', [
        'alimentation' => 'groceries', 'restaurant' => 'food',
        'beaute' => 'health', 'bien-etre' => 'health', 'optique' => 'health', 'hygiene' => 'health', 'sante' => 'health',
        'transport' => 'transport', 'auto-moto' => 'transport', 'station' => 'transport',
        'maison' => 'home',
        'loisirs' => 'leisure', 'cinema' => 'leisure', 'spectacle' => 'leisure', 'sport-activites' => 'leisure',
        'hebergement' => 'leisure', 'voyages' => 'leisure', 'evasion' => 'leisure',
        'shopping' => 'shopping',
    ]);
}

function directory_term_categories(string $source): array {
    global $wpdb;
    $taxonomy = (string) apply_filters('bigce_budget_partner_taxonomy',
        in_array('categorie', get_object_taxonomies($source), true) ? 'categorie' : '', $source);
    if ($taxonomy === '' || !taxonomy_exists($taxonomy)) {
        return [];
    }
    $rows = $wpdb->get_results($wpdb->prepare(
        "SELECT tr.object_id, t.slug FROM {$wpdb->term_relationships} tr
         INNER JOIN {$wpdb->term_taxonomy} tt ON tt.term_taxonomy_id = tr.term_taxonomy_id
         INNER JOIN {$wpdb->terms} t ON t.term_id = tt.term_id
         INNER JOIN {$wpdb->posts} p ON p.ID = tr.object_id
         WHERE tt.taxonomy = %s AND p.post_type = %s AND p.post_status = 'publish' AND p.post_password = ''
         ORDER BY tt.parent = 0, tt.term_id", $taxonomy, $source
    ), ARRAY_A);
    $rules = directory_term_rules();
    $categories = categories();
    $found = [];
    foreach ((array) $rows as $row) {
        $id = (int) $row['object_id'];
        if (isset($found[$id])) {
            continue;
        }
        foreach ($rules as $needle => $category) {
            if (isset($categories[$category]) && str_contains((string) $row['slug'], (string) $needle)) {
                $found[$id] = $category;
                break;
            }
        }
    }
    return $found;
}

function directory_types(): array {
    $types = get_post_types(['_builtin'=>false], 'objects');
    return array_filter($types, static function ($type) {
        return $type->show_ui || $type->publicly_queryable;
    });
}

function directory_label(string $value): string {
    $value = trim(sanitize_text_field(html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8')));
    return preg_match('/^.{1,120}$/uD', $value) ? $value : '';
}

/** CSV columns: name;alias|alias;category;optional post ID. One row per key. */
function directory_parse(string $csv): array {
    $rows = $errors = [];
    $categories = categories();
    $csv = preg_replace('/^\xEF\xBB\xBF/', '', $csv);
    foreach (preg_split('/\r\n|\r|\n/', $csv) as $i => $line) {
        if (trim($line) === '') {
            continue;
        }
        $fields = array_map('trim', str_getcsv($line, ';', '"', ''));
        [$name, $labels, $category, $id] = array_pad($fields, 4, '');
        if (!$rows && in_array(strtolower($name), ['nom','enseigne'], true) &&
            in_array(strtolower($labels), ['alias','alias ticket'], true)) {
            continue;
        }
        $prefix = 'Ligne ' . ($i + 1) . ' — ';
        $name = directory_label($name);
        $norm = directory_normalize($name);
        // Catégorie vide : la fiche liée garde sa rubrique du site, une entrée autonome passe en « other ».
        $category = strtolower($category);
        if (count($fields) > 4 || !$name || !$norm) {
            $errors[] = $prefix . 'vérifie le nom et le nombre de colonnes.';
            continue;
        }
        if ($category !== '' && !isset($categories[$category])) {
            $errors[] = $prefix . 'code de catégorie inconnu.';
            continue;
        }
        if ($id !== '' && (!preg_match('/^[1-9][0-9]{0,17}$/D', $id))) {
            $errors[] = $prefix . 'l’identifiant WordPress doit être un entier positif.';
            continue;
        }
        $aliases = [];
        foreach (explode('|', $labels) as $alias) {
            if (trim($alias) === '') {
                continue;
            }
            $alias = directory_label($alias);
            if (!directory_normalize($alias)) {
                $errors[] = $prefix . 'alias non valide ou trop court.';
                continue 2;
            }
            $aliases[] = $alias;
        }
        $key = $id !== '' ? 'p:' . $id : 'm:' . substr(hash('sha256', $norm), 0, 62);
        if (isset($rows[$key])) {
            $errors[] = $prefix . 'réunis les alias de cette même enseigne sur une seule ligne.';
            continue;
        }
        $rows[$key] = compact('name', 'aliases', 'category', 'id');
    }
    return [$rows, $errors];
}

/**
 * The filter supplies additional active partners, never a client-supplied ID.
 *
 * add_filter('bigce_budget_directory_entries', function (array $entries) {
 *     // Use a stable, unique identifier from your own directory.
 *     $entries[] = ['id'=>'registry:123', 'name'=>'Nom public',
 *                   'aliases'=>['Nom du ticket'], 'category'=>'food'];
 *     return $entries;
 * });
 * Keep any expensive remote synchronization outside the request path.
 */
function directory_build(array $config, array $posts, array $external): array {
    $items = $lookup = $conflicts = $missing = [];
    [$rows, $errors] = directory_parse($config['csv']);
    $sources = [];
    foreach ($posts as $post) {
        $name = directory_label((string) $post['post_title']);
        if ($name === '') {
            continue;
        }
        $key = 'p:' . (int) $post['ID'];
        $sources[$key] = ['name'=>$name, 'aliases'=>[], 'category'=>(string) ($post['category'] ?? 'other')];
    }
    foreach ($rows as $key => $entry) {
        if ($entry['id'] !== '') {
            if (!isset($sources[$key])) {
                $missing[] = $entry['id'];
                continue;
            }
            // Bound aliases must follow the published life of this post.
            $sources[$key]['aliases'] = $entry['aliases'];
            if ($entry['category'] !== '') {
                $sources[$key]['category'] = $entry['category'];
            }
        } else {
            $sources[$key] = $entry;
        }
    }
    $duplicates = [];
    foreach ($external as $entry) {
        if (!is_array($entry) || !is_scalar($entry['id'] ?? null) || !is_string($entry['name'] ?? null)) {
            continue;
        }
        $id = trim((string) $entry['id']);
        $name = directory_label($entry['name']);
        if ($id === '' || $name === '') {
            continue;
        }
        $key = 'x:' . substr(hash('sha256', $id), 0, 62);
        if (isset($sources[$key])) {
            $duplicates[$key] = true;
            continue;
        }
        $sources[$key] = [
            'name'=>$name, 'aliases'=>(array) ($entry['aliases'] ?? []),
            'category'=>is_string($entry['category'] ?? null) ? $entry['category'] : 'other',
        ];
    }
    if ($duplicates) {
        $errors[] = 'Identifiants externes en double, fiches suspendues (' . count($duplicates) . ').';
        $sources = array_diff_key($sources, $duplicates);
    }
    $categories = categories();
    foreach ($sources as $key => $entry) {
        $name = $entry['name'];
        $category = isset($categories[$entry['category']]) ? $entry['category'] : 'other';
        $items[$key] = compact('key', 'name', 'category');
        foreach (array_merge([$name], $entry['aliases']) as $label) {
            $norm = is_string($label) ? directory_normalize(directory_label($label)) : '';
            if ($norm === '') {
                continue;
            }
            if (isset($lookup[$norm]) && $lookup[$norm] !== $key) {
                if ($lookup[$norm] !== false) {
                    $conflicts[$norm][] = $lookup[$norm];
                }
                $conflicts[$norm][] = $key;
                $lookup[$norm] = false;
            } else {
                $lookup[$norm] = $key;
            }
        }
    }
    return compact('items', 'lookup', 'conflicts', 'missing', 'errors');
}

/** Invalidate on post changes, option changes or explicit synchronization. */
function directory_index(bool $refresh = false): array {
    global $wpdb;
    static $memo = [];
    $config = directory_config();
    $source = $config['source'];
    $active = $source !== '' && isset(directory_types()[$source]);
    $external = has_filter('bigce_budget_directory_entries');
    $revision = hash('sha256', serialize([
        1, $config, $active ? wp_cache_get_last_changed('posts') : '-', $active, $external,
        get_current_blog_id(),
    ]));
    if (!$refresh && isset($memo[$revision])) {
        return $memo[$revision];
    }
    if (!$refresh && !$external) {
        $cache = wp_cache_get('partners', 'bigce_budget');
        if (is_array($cache) && ($cache['revision'] ?? '') === $revision) {
            return $memo[$revision] = $cache['index'];
        }
    }
    $posts = [];
    if ($active) {
        // Do not hydrate full post bodies, taxonomies and metadata to read two columns.
        $posts = $wpdb->get_results($wpdb->prepare(
            "SELECT ID, post_title FROM {$wpdb->posts}
             WHERE post_type = %s AND post_status = 'publish' AND post_password = ''
             ORDER BY post_title, ID", $source
        ), ARRAY_A);
        if (is_array($posts) && $posts) {
            $terms = directory_term_categories($source);
            foreach ($posts as &$post) {
                $post['category'] = $terms[(int) $post['ID']] ?? 'other';
            }
            unset($post);
        }
    }
    $extra = apply_filters('bigce_budget_directory_entries', []);
    $index = directory_build($config, (array) $posts, is_array($extra) ? $extra : []);
    if ($source !== '' && !$active) {
        $index['errors'][] = 'Type de fiche indisponible. Ses partenaires et leurs alias sont suspendus.';
    }
    if ($active && $posts === null) {
        $index['errors'][] = 'Lecture des fiches impossible. Relance la synchronisation.';
    } elseif (!$external) {
        wp_cache_set('partners', compact('revision', 'index'), 'bigce_budget', 900);
    }
    $memo = [$revision=>$index];
    return $index;
}

function directory_match(string $merchant): ?array {
    $norm = directory_normalize($merchant);
    if ($norm === '') {
        return null;
    }
    $index = directory_index();
    $key = $index['lookup'][$norm] ?? false;
    return $key ? $index['items'][$key] : null;
}

function directory_count(): int {
    return count(array_unique(array_filter(directory_index()['lookup'])));
}

function directory_admin(): void {
    if (!current_user_can('manage_options')) {
        wp_die('Accès réservé à l’administration.', '', ['response'=>403]);
    }
    $saved = directory_config();
    $draft = $saved;
    $types = directory_types();
    $errors = [];
    $success = $test = '';
    $refresh = false;
    $url = admin_url('admin.php?page=bigce-budget&tab=directory');
    if (isset($_POST['bce_dir_action'])) {
        $field = static function (string $key): string {
            return is_string($_POST[$key] ?? null) ? wp_unslash($_POST[$key]) : '';
        };
        $action = $field('bce_dir_action');
        check_admin_referer('bigce_budget_directory', $action === 'save' ? 'bce_dir_nonce_save' : 'bce_dir_nonce');
        if ($action === 'save') {
            $source = $field('bce_dir_source');
            $csv = trim($field('bce_dir_csv'));
            $draft = compact('source', 'csv');
            if (!isset($_POST['bce_dir_csv'], $_POST['bce_dir_source']) ||
                !is_string($_POST['bce_dir_csv']) || !is_string($_POST['bce_dir_source'])) {
                $errors[] = 'Envoi incomplet. Recharge la page avant de réessayer.';
            } elseif (!hash_equals(hash('sha256', serialize($saved)), $field('bce_dir_version'))) {
                $errors[] = 'Le catalogue a changé entre-temps. Copie tes lignes, recharge la page et compare les versions.';
            } elseif ($source !== '' && !isset($types[$source])) {
                $errors[] = 'Sélectionne un type de fiche disponible.';
            } elseif (strlen($csv) > 524288 || !preg_match('//u', $csv) || str_contains($csv, "\0")) {
                $errors[] = 'Le catalogue doit être en UTF-8 et peser au plus 512 Kio.';
            } else {
                [, $errors] = directory_parse($csv);
                if (!$errors) {
                    if ($draft !== $saved && !update_option('bigce_budget_directory', $draft, false)) {
                        $errors[] = 'Échec de l’enregistrement. Réessaie après vérification de la base.';
                    } else {
                        $saved = $draft;
                        $success = 'Catalogue enregistré et synchronisé.';
                        $refresh = true;
                    }
                }
            }
        } elseif ($action === 'test') {
            $test = directory_label($field('bce_dir_test'));
            if ($test === '') {
                $errors[] = 'Saisis un nom d’enseigne de 120 caractères maximum.';
            }
        } elseif ($action === 'refresh') {
            $refresh = true;
            $success = 'Catalogue relu.';
        }
    }
    $index = directory_index($refresh);
    $cats = categories();
    $errors = array_merge($errors, $index['errors']);
    $postItems = array_filter($index['items'], static fn ($entry) => str_starts_with($entry['key'], 'p:'));
    ?>
    <h2>Reconnaissance des partenaires</h2>
    <p><strong><?php echo esc_html(number_format_i18n(directory_count())); ?> enseigne(s) reconnue(s)</strong>
        · <?php echo count($postItems); ?> fiche(s) WordPress
        · <?php echo count($index['conflicts']); ?> libellé(s) ambigu(s)</p>
    <?php if ($success) : ?>
        <div class="notice notice-success inline"><p><?php echo esc_html($success); ?></p></div>
    <?php endif; ?>
    <?php if ($errors) : ?>
        <div class="notice notice-error inline"><p><?php echo esc_html(implode(' ', array_slice($errors, 0, 8))); ?></p></div>
    <?php endif; ?>
    <?php if ($index['missing']) : ?>
        <div class="notice notice-warning inline"><p>Fiches non publiées ou absentes de la source, alias suspendus pour les ID
            <?php echo esc_html(implode(', ', $index['missing'])); ?>.</p></div>
    <?php endif; ?>
    <?php if ($index['conflicts']) : ?>
        <div class="notice notice-warning inline">
            <p><strong>Aucun point pour ces libellés ambigus.</strong> Corrige les alias ou rattache chaque ligne à l’ID de sa fiche.</p>
            <ul>
            <?php foreach ($index['conflicts'] as $label => $keys) :
                $titles = [];
                foreach (array_unique($keys) as $key) {
                    $origin = str_starts_with($key, 'p:') ? 'WP ' . substr($key, 2) :
                        (str_starts_with($key, 'x:') ? 'externe' : 'catalogue');
                    $titles[] = $index['items'][$key]['name'] . ' (' . $origin . ')';
                }
                ?>
                <li><code><?php echo esc_html($label); ?></code> — <?php echo esc_html(implode(' / ', $titles)); ?></li>
            <?php endforeach; ?>
            </ul>
        </div>
    <?php endif; ?>
    <form action="<?php echo esc_url($url); ?>" method="post">
        <?php wp_nonce_field('bigce_budget_directory', 'bce_dir_nonce', false); ?>
        <label for="bce-dir-test"><strong>Tester un nom lu sur un ticket</strong></label>
        <p><input id="bce-dir-test" name="bce_dir_test" class="regular-text" maxlength="120"
                  value="<?php echo esc_attr($test); ?>" placeholder="Nom exact imprimé sur le ticket">
        <button class="button" name="bce_dir_action" value="test">Tester</button>
        <button class="button" name="bce_dir_action" value="refresh">Resynchroniser</button></p>
        <?php if ($test !== '') :
            $matched = directory_match($test); ?>
            <p role="status"><strong><?php
                echo esc_html($matched ? 'Partenaire reconnu — ' . $matched['name'] . ' · ' . $cats[$matched['category']] :
                    (isset($index['conflicts'][directory_normalize($test)]) ? 'Correspondance ambiguë.' : 'Aucun partenaire reconnu.'));
            ?></strong></p>
        <?php endif; ?>
    </form>
    <hr>
    <form action="<?php echo esc_url($url); ?>" method="post">
        <?php wp_nonce_field('bigce_budget_directory', 'bce_dir_nonce_save', false); ?>
        <input type="hidden" name="bce_dir_version" value="<?php echo esc_attr(hash('sha256', serialize($saved))); ?>">
        <h3><label for="bce-dir-source">Annuaire WordPress</label></h3>
        <select name="bce_dir_source" id="bce-dir-source">
            <option value="">Aucune source WordPress</option>
            <?php foreach ($types as $slug => $type) : ?>
            <option value="<?php echo esc_attr($slug); ?>" <?php selected($draft['source'], $slug); ?>>
                <?php echo esc_html($type->labels->name . ' (' . $slug . ')'); ?>
            </option>
            <?php endforeach; ?>
        </select>
        <p class="description">Choisis uniquement un type de contenu réservé aux partenaires actifs. Chaque titre publié sans mot de passe devient éligible. Les modifications suivent automatiquement les fiches.</p>
        <?php if ($postItems) : ?>
        <details>
            <summary style="cursor:pointer">Consulter les titres et ID synchronisés</summary>
            <div style="max-height:16rem;overflow:auto">
                <table class="widefat striped">
                    <thead><tr><th>ID WP</th><th>Enseigne</th><th>Catégorie</th></tr></thead>
                    <tbody>
                    <?php foreach ($postItems as $row) : ?>
                    <tr><td><?php echo esc_html(substr($row['key'], 2)); ?></td>
                        <td><?php echo esc_html($row['name']); ?></td>
                        <td><?php echo esc_html($cats[$row['category']]); ?></td></tr>
                    <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </details>
        <?php endif; ?>
        <h3><label for="bce-dir-csv">Catalogue complémentaire et alias</label></h3>
        <p>Colle ou modifie les lignes CSV séparées par des points-virgules. Une ligne par enseigne, 512 Kio maximum.
            L’enregistrement remplace le contenu précédent de ce champ.</p>
        <p><code>Nom;Alias 1|Alias 2;Catégorie;ID WP</code> · Seul le nom est obligatoire.</p>
        <textarea name="bce_dir_csv" id="bce-dir-csv" spellcheck="false" rows="10" class="large-text code"
            placeholder="Nom du commerce;Libellé de caisse|Deuxième libellé;food"><?php echo esc_textarea($draft['csv']); ?></textarea>
        <p>Exemple fictif pour un partenaire autonome <code>Café du Quai;CAFE DU QUAI PAPEETE|SARL DU QUAI;food</code>.</p>
        <p>Pour une fiche existante, ajoute son ID en dernière colonne, par exemple <code>Café du Quai;SARL DU QUAI;food;123</code>.
           Son titre WordPress reste la référence. Ses alias sont désactivés si elle est dépubliée.
           Sans ID, l’entrée reste active même si une fiche du même nom est retirée.</p>
        <p>La comparaison porte sur le nom entier, sans distinction de casse ni d’accents.
            Prévois un alias par point de vente. Trois caractères alphanumériques au minimum, dont une lettre.</p>
        <p>Codes disponibles
            <?php foreach ($cats as $slug => $title) : ?>
                <code><?php echo esc_html($slug); ?></code> <?php echo esc_html($title); ?> &nbsp;
            <?php endforeach; ?>
        </p>
        <p class="submit"><button type="submit" class="button button-primary" name="bce_dir_action" value="save">Enregistrer et synchroniser</button></p>
    </form>
    <?php
}
