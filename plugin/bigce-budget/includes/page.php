<?php
namespace BigCE\Budget;
defined('ABSPATH') || exit;
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo('charset'); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#F7EFE2">
<?php wp_head(); ?>
<style>body.bce-budget-page{margin:0!important;padding:0!important;background:#F7EFE2!important}</style>
</head>
<body <?php body_class('bce-budget-page'); ?>>
<?php wp_body_open(); echo render_app(); wp_footer(); ?>
</body></html>
