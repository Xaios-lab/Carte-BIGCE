document.addEventListener('click', event => {
  const box = event.target.closest('.bce-media')?.closest('.bce-ad');
  if (!box) return;
  const dialog = wp.media({title:'Choisir une bannière',button:{text:'Utiliser cette image'},library:{type:'image'},multiple:false});
  dialog.on('select', () => {
    const image = dialog.state().get('selection').first().toJSON();
    box.querySelector('input[type=hidden]').value = image.id;
    const alt = box.querySelector('input[type=text]');
    if (!alt.value) alt.value = image.alt || image.title;
    const preview = box.querySelector('.bce-preview');
    preview.src = image.sizes?.medium?.url || image.url;
    preview.hidden = false;
  });
  dialog.open();
});
