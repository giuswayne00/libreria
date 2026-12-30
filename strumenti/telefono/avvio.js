LIB.gallery.init();
LIB.store.subscribe(()=>LIB.gallery.refresh());
LIB.store.init().then(()=>LIB.gallery.refresh());
document.getElementById("carica").onclick=()=>LIB.menu.open();
