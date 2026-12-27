/* Baseline support for older Android WebViews. Only fill missing APIs. */
(function(){
  if(typeof NodeList!=='undefined'&&!NodeList.prototype.forEach)NodeList.prototype.forEach=Array.prototype.forEach;
  if(!Array.prototype.includes)Object.defineProperty(Array.prototype,'includes',{configurable:true,writable:true,value:function(a){return this.indexOf(a)!==-1}});
  if(!String.prototype.includes)String.prototype.includes=function(s){return this.indexOf(s)!==-1};
  if(!Object.values)Object.values=function(o){return Object.keys(o).map(function(k){return o[k]})};
  if(!Object.entries)Object.entries=function(o){return Object.keys(o).map(function(k){return [k,o[k]]})};
  if(!Math.sign)Math.sign=function(x){return x===0?0:x<0?-1:1};
  if(!Number.isInteger)Number.isInteger=function(n){return typeof n==='number'&&isFinite(n)&&n===Math.floor(n)};
  if(!Element.prototype.remove)Element.prototype.remove=function(){if(this.parentNode)this.parentNode.removeChild(this)};
  if(!Element.prototype.matches)Element.prototype.matches=Element.prototype.webkitMatchesSelector;
  if(!Element.prototype.closest)Element.prototype.closest=function(s){var el=this;while(el){if(el.matches(s))return el;el=el.parentElement}return null};
})();
