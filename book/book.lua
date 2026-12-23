-- Pandoc filter for the book (scripts/build-book.py), shared by both outputs.
-- PDF (LaTeX): the guide's elements become the environments in book/template.tex, claims become notes at the end of
-- the chapter, figures float in running text and stay put inside framed boxes, tables get column widths.
-- EPUB: elements stay as classed divs for book/epub.css; claims become notes, parts become headings.
local latex = FORMAT:match('latex') ~= nil
local S = pandoc.utils.stringify

-- the scenes: SVG in the EPUB, the PDF beside it for LaTeX
local function pic(src) return latex and src:gsub('%.svg$', '.pdf') or src end

local function raw(s) return pandoc.RawBlock('latex', s) end
local function tex_inlines(inl)                       -- inlines rendered as a LaTeX string
  return pandoc.write(pandoc.Pandoc({ pandoc.Plain(inl) }), 'latex'):gsub('%s+$', '')
end

-- A framed box cannot hold a float: its figures become a centred image with \captionof.
local function fixed_figure(fig)
  local img
  fig.content:walk({ Image = function(i) img = img or i end })
  if not img then return { fig } end
  local cap = fig.caption and fig.caption.long and pandoc.utils.blocks_to_inlines(fig.caption.long) or {}
  return {
    raw('\\par\\medskip\\begin{center}\\includegraphics[width=\\linewidth,height=0.65\\textheight,keepaspectratio]{' .. img.src .. '}'),
    raw('\\captionof{figure}{' .. tex_inlines(cap) .. '}\\end{center}'),
  }
end

-- A float taller than the page runs over the margin: a long caption (demo captions print as text) gets a lower
-- picture cap than template.tex's 0.85\textheight. About 70 caption characters per line, a line about 2.4% of the page.
function Figure(fig)
  if not latex then return end
  local text = S(fig.caption.long or {})
  local lines = math.ceil((utf8.len(text) or #text) / 70)
  local cap = math.floor(92 - 2.4 * lines)
  if cap >= 85 then return end
  fig.content = fig.content:walk({ Image = function(i) i.attributes.height = cap .. '%'; return i end })
  return fig
end

-- The first paragraph of an element is its label, its first heading the title; both leave the body.
local function take_label_title(blocks)
  local label, title, rest = nil, nil, {}
  for _, b in ipairs(blocks) do
    if not label and not title and (b.t == 'Para' or b.t == 'Plain') then label = b.content
    elseif not title and b.t == 'Header' then title = b.content
    else table.insert(rest, b) end
  end
  return label, title, rest
end

-- framed: a tcolorbox, so figures must not float; otherwise running text with a subheading
local function wrap(env, args, body, framed)
  local out = { raw('\\begin{' .. env .. '}' .. args) }
  for _, b in ipairs(body) do
    if framed and b.t == 'Figure' then for _, x in ipairs(fixed_figure(b)) do table.insert(out, x) end
    else table.insert(out, b) end
  end
  table.insert(out, raw('\\end{' .. env .. '}'))
  return out
end

function Span(el)
  if el.classes:includes('fn') then
    if latex then return pandoc.RawInline('latex', '\\endnote{' .. tex_inlines(el.content) .. '}') end
    return pandoc.Note({ pandoc.Plain(el.content) })
  end
end

function Link(el)
  if latex and el.classes:includes('term') then return el.content end   -- glossary terms read as plain text in print
end

function Header(el)
  if latex and el.level == 1 and el.classes:includes('unnumbered') then  -- front matter: in the contents and running head
    return raw('\\addchap{' .. tex_inlines(el.content) .. '}\\label{' .. el.identifier .. '}')
  end
end

function Div(el)
  local c = el.classes
  if c:includes('colophon') then return (not latex) and el or {} end   -- print has a copyright page instead
  if c:includes('chapnotes') then return latex and raw('\\printchapternotes') or {} end
  if c:includes('mainmatter') then return latex and raw('\\mainmatter') or {} end
  if c:includes('appendix') then return latex and raw('\\cleardoublepage\\appendix\\addcontentsline{toc}{part}{Appendices}') or {} end
  if c:includes('part') then
    if latex then return raw('\\part{' .. tex_inlines({ pandoc.Str(S(el)) }) .. '}') end
    return pandoc.Header(1, el.content[1].content, pandoc.Attr('', { 'unnumbered', 'part' }))
  end

  if not latex then
    -- EPUB: titles of framed elements are labels, not section headings; Engineer depth and security notes are sections
    local sub = c:includes('eng') or c:includes('note-warn')
    local box = c:includes('note') or c:includes('debate') or c:includes('quiz') or c:includes('goals')
    if sub or box then
      return el:walk({ Header = function(h)
        if sub then h.level = 2; return h end
        return pandoc.Div({ pandoc.Para({ pandoc.Strong(h.content) }) }, pandoc.Attr('', { 'box-title' }))
      end })
    end
    return nil
  end

  if c:includes('note-art') then
    local img; el:walk({ Image = function(i) img = img or i end })
    return raw('%noteart ' .. pic(img.src))                    -- placed by its note, below
  end
  if c:includes('art') then
    local img; el:walk({ Image = function(i) img = img or i end })
    return img and raw('\\begin{center}\\includegraphics[width=0.72\\linewidth]{' .. pic(img.src) .. '}\\end{center}\\vspace{-0.5\\baselineskip}') or {}
  end
  if c:includes('lede') or c:includes('subtitle') then
    local inl = pandoc.utils.blocks_to_inlines(el.content)
    local style = c:includes('lede') and '\\large' or '\\Large\\sffamily'
    table.insert(inl, 1, pandoc.RawInline('latex', '\\noindent{' .. style .. '\\color{lede}'))
    table.insert(inl, pandoc.RawInline('latex', '\\par}\\bigskip'))
    return pandoc.Para(inl)
  end
  if c:includes('goals') then
    local label, _, rest = take_label_title(el.content)
    return wrap('goalsbox', '{' .. tex_inlines(label or {}) .. '}', rest, true)
  end
  if c:includes('eng') then
    local _, title, rest = take_label_title(el.content)
    return wrap('engbox', '{' .. tex_inlines(title or {}) .. '}', rest, false)
  end
  if c:includes('note') then
    local label, title, rest = take_label_title(el.content)
    if c:includes('note-warn') then
      return wrap('secnote', '{' .. tex_inlines(label or {}) .. '}{' .. tex_inlines(title or {}) .. '}', rest, false)
    end
    local rule, opts = c:includes('note-key') and 'amber' or 'line', ''
    for i, b in ipairs(rest) do                          -- a scene stands in a column on the right
      if b.t == 'RawBlock' and b.text:match('^%%noteart ') then
        table.remove(rest, i); opts = '[sidebyside, sidebyside align=top, lower separated=false, righthand width=0.4\\linewidth, sidebyside gap=12pt]'
        table.insert(rest, raw('\\tcblower\\includegraphics[width=\\linewidth]{' .. b.text:sub(10) .. '}')); break
      end
    end
    return wrap('notebox', opts .. '{' .. rule .. '}{' .. tex_inlines(label or {}) .. '}{' .. tex_inlines(title or {}) .. '}', rest, true)
  end
  if c:includes('quiz') then return wrap('quizbox', '', el.content, true) end
  if c:includes('debate') then
    local label, title, rest = take_label_title(el.content)
    local body = {}
    for _, b in ipairs(rest) do
      if b.t == 'Div' and b.classes:includes('debate-sides') then
        for _, side in ipairs(b.content) do
          if side.t == 'Div' then           -- a side: who argues it (bold), its proponents (italic), points, sources
            table.insert(body, raw('\\par\\medskip'))
            for i, x in ipairs(side.content) do
              if i == 1 then table.insert(body, raw('{\\sffamily\\bfseries ' .. tex_inlines(x.content) .. '}\\par'))
              elseif i == 2 and x.t == 'Para' then table.insert(body, raw('{\\small\\itshape ' .. tex_inlines(x.content) .. '}\\par'))
              else table.insert(body, x) end
            end
          end
        end
      else table.insert(body, b) end
    end
    return wrap('debatebox', '{' .. tex_inlines(label or {}) .. '}{' .. tex_inlines(title or {}) .. '}', body, true)
  end
end

-- Tables from the guide's Markdown arrive without column widths, so LaTeX would set each column on one line.
-- Each column gets a share of the line proportional to the square root of its longest cell.
function Table(tbl)
  if not latex then return nil end
  local n, longest = #tbl.colspecs, {}
  for i = 1, n do longest[i] = 4 end
  local function scan(rows)
    for _, row in ipairs(rows) do
      for i, cell in ipairs(row.cells) do
        if i <= n then longest[i] = math.max(longest[i], #S(cell.contents)) end
      end
    end
  end
  scan(tbl.head.rows)
  for _, body in ipairs(tbl.bodies) do scan(body.body) end
  local w, total = {}, 0
  for i = 1, n do w[i] = math.sqrt(longest[i]); total = total + w[i] end
  for i = 1, n do tbl.colspecs[i] = { tbl.colspecs[i][1], 0.97 * w[i] / total } end
  return tbl
end
