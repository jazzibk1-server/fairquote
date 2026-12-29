(function(){
  var data = JSON.parse(document.getElementById('kit-data').textContent);
  var $ = function(id){return document.getElementById(id)};
  var num = function(id){var v=parseFloat($(id).value);return isFinite(v)&&v>0?v:0};
  var fmt = function(n){return n.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})};
  function run(){
    var sub=0, mins=0, mats=0;
    data.services.forEach(function(s,i){
      var q=num('q'+i); sub+=q*s[2]; mins+=q*s[3]; mats+=q*s[4];
    });
    var price = sub>0 ? Math.max(sub, num('minimum')) : 0;
    var mph = num('mph') || 30;
    var labor=(mins/60+num('miles')/mph)*num('crew')*num('wage');
    var vehicle=num('miles')*num('permile');
    var oh=num('overhead')/100, target=num('target')/100;
    var cost=labor+mats+vehicle+price*oh;
    var profit=price-cost, margin=price>0?profit/price:0;
    var floor=(1-oh-target)>0?(labor+mats+vehicle)/(1-oh-target):0;
    $('r-price').textContent=fmt(price);
    $('r-cost').textContent=fmt(cost);
    $('r-profit').textContent=fmt(profit);
    $('r-margin').textContent=Math.round(margin*100)+'%';
    var v=$('verdict');
    if(price===0){v.className='';v.textContent='Enter a quantity to see the numbers.';}
    else if(margin>=target){v.className='ok';v.textContent='This job meets your target margin.';}
    else{v.className='low';v.textContent='Below your target. Charge at least '+fmt(floor)+' to hit it.';}
  }
  document.querySelectorAll('input').forEach(function(el){el.addEventListener('input',run)});
  run();
})();
