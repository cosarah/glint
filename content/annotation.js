/* Glint — DOM annotation operations (pure DOM functions, no state) */

'use strict';

/**
 * Create a ruby annotation element for a word
 */
function createAnnotation(word, translation, type) {
  if (type === undefined) type = 'manual';
  var ruby = document.createElement('ruby');
  ruby.className = 'glint-annotation';
  ruby.dataset.glintWord = word.toLowerCase();
  if (type === 'scan') {
    ruby.classList.add('glint-scan');
  }

  ruby.textContent = word;

  var rt = document.createElement('rt');
  rt.className = 'glint-rt';
  if (type === 'scan') {
    rt.classList.add('glint-rt-scan');
  }
  rt.textContent = translation;

  // Click on rt to remove annotation
  rt.addEventListener('click', function(e) {
    e.preventDefault();
    e.stopPropagation();
    var textNode = document.createTextNode(word);
    ruby.parentNode.replaceChild(textNode, ruby);
    // Merge adjacent text nodes
    textNode.parentNode.normalize();
  });

  ruby.appendChild(rt);
  return ruby;
}

/**
 * Annotate a specific word in a text node
 */
function annotateTextNode(textNode, wordStart, wordEnd, translation, type) {
  if (type === undefined) type = 'manual';
  var text = textNode.textContent;
  var word = text.substring(wordStart, wordEnd);

  // Split the text node to isolate the word
  var beforeText = text.substring(0, wordStart);
  var afterText = text.substring(wordEnd);

  var ruby = createAnnotation(word, translation, type);

  var parent = textNode.parentNode;
  var frag = document.createDocumentFragment();

  if (beforeText) {
    frag.appendChild(document.createTextNode(beforeText));
  }
  frag.appendChild(ruby);
  if (afterText) {
    frag.appendChild(document.createTextNode(afterText));
  }

  parent.replaceChild(frag, textNode);
  return ruby;
}

/**
 * Show a loading indicator at the annotation position
 */
function showLoading(textNode, wordStart, wordEnd) {
  return annotateTextNode(textNode, wordStart, wordEnd, '...', 'loading');
}

/**
 * Update a loading annotation with the actual translation
 */
function updateAnnotation(rubyElement, translation, type) {
  if (type === undefined) type = 'manual';
  var rt = rubyElement.querySelector('.glint-rt');
  if (rt) {
    rt.textContent = translation;
    rt.classList.remove('glint-rt-loading');
    if (type === 'scan') {
      rt.classList.add('glint-rt-scan');
      rubyElement.classList.add('glint-scan');
    }
  }
  rubyElement.classList.remove('glint-loading');
}
