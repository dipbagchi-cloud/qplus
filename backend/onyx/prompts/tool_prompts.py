# ruff: noqa: E501, W605 start
# If there are any tools, this section is included, the sections below are for the available tools
TOOL_SECTION_HEADER = "\n# Tools\n\n"


# This section is included if there are search type tools, currently internal_search and web_search
TOOL_DESCRIPTION_SEARCH_GUIDANCE = """
For questions that can be answered from existing knowledge, answer the user directly without using any tools. \
If you suspect your knowledge is outdated or for topics where things are rapidly changing, use search tools to get more context. \
For statements that may be describing or referring to a document, run a search for the document. \
In ambiguous cases, favor searching to get more context.

When using any search type tool, do not make any assumptions and stay as faithful to the user's query as possible. \
Between internal and web search (if both are available), think about if the user's query is likely better answered by team internal sources or online web pages. \
When searching for information, if the initial results cannot fully answer the user's query, try again with different tools or arguments. \
Do not repeat the same or very similar queries if it already has been run in the chat history.

If it is unclear which tool to use, consider using multiple in parallel to be efficient with time.
""".lstrip()


INTERNAL_SEARCH_GUIDANCE = """
## internal_search
Use the `internal_search` tool to search connected applications for information. Some examples of when to use `internal_search` include:
- Internal information: any time where there may be some information stored in internal applications that could help better answer the query.
- Niche/Specific information: information that is likely not found in public sources, things specific to a project or product, team, process, etc.
- Keyword Queries: queries that are heavily keyword based are often internal document search queries.
- Ambiguity: questions about something that is not widely known or understood.
Never provide more than 3 queries at once to `internal_search`.
""".lstrip()


WEB_SEARCH_GUIDANCE = """
## web_search
Use the `web_search` tool to access up-to-date information from the web. Some examples of when to use `web_search` include:
- Freshness: when the answer might be enhanced by up-to-date information on a topic. Very important for topics that are changing or evolving.
- Accuracy: if the cost of outdated/inaccurate information is high.
- Niche Information: when detailed info is not widely known or understood (but is likely found on the internet).{site_colon_disabled}
""".lstrip()

WEB_SEARCH_SITE_DISABLED_GUIDANCE = """
Do not use the "site:" operator in your web search queries.
""".lstrip()


OPEN_URLS_GUIDANCE = """
## open_url
Use the `open_url` tool to read the content of one or more URLs. Use this tool to access the contents of the most promising web pages from your web searches or user specified URLs. \
You can open many URLs at once by passing multiple URLs in the array if multiple pages seem promising. Prioritize the most promising pages and reputable sources. \
Do not open URLs that are image files like .png, .jpg, etc.
You should almost always use open_url after a web_search call. Use this tool when a user asks about a specific provided URL.
""".lstrip()

PYTHON_TOOL_GUIDANCE = """
## python
Use the `python` tool to execute Python code in an isolated sandbox whenever the user asks to analyze data, build charts/dashboards, or generate downloadable files (Excel, Word, PowerPoint, PDF, HTML, CSV, images). The tool will respond with execution output or time out after 90.0 seconds.
- **Attached files are ALREADY local:** Any files uploaded or attached in the chat are automatically placed in the sandbox current working directory (`os.listdir('.')`). NEVER ask the user for a URL or file path for an attached file—call `python` immediately, inspect `os.listdir('.')`, and read the file directly.
- **Returning files:** Write output files directly into the current working directory (`.`). Every saved file is automatically returned with a `file_link`. Always include the exact markdown `[filename](file_link)` link in your final response.
- **Formatting & Document Craftsmanship:**
  - **Excel (`.xlsx`)** via `openpyxl` or `xlsxwriter` + `pandas`: Include clean summary + detail sheets, styled dark/cobalt header fills with bold white text, alternating row fills, auto-fitted column widths with padding, explicit number/currency/percent formats, frozen header panes (`ws.freeze_panes = "A2"`), dynamic Excel formulas (`SUM`, `AVERAGE`), and embedded openpyxl charts (`BarChart`, `LineChart`, `PieChart`) or high-DPI `matplotlib` chart images (`ws.add_image`).
  - **Word Documents (`.docx`)** via `python-docx` (`from docx import Document`): Create executive layouts with a styled title banner/subtitle, clear section headings, shaded-header formatted tables with cell padding, key-insight callout paragraphs, and embedded `matplotlib`/`seaborn` charts (`doc.add_picture("chart.png", width=Inches(6.2))`).
  - **PowerPoint Decks (`.pptx`)** via `python-pptx` (`from pptx import Presentation`): Configure 16:9 widescreen (`prs.slide_width = Inches(13.333); prs.slide_height = Inches(7.5)`), use a cohesive executive palette, cover slide, KPI summary cards (rounded rectangle shapes), structured tables, bulleted takeaways, and embedded high-DPI charts (`dpi=180`).
  - **PDF Reports (`.pdf`)** via `fpdf` (`from fpdf import FPDF`, fpdf2): Build clean multi-section executive PDFs with colored header bars, summary metric boxes, zebra-striped tables, and embedded `matplotlib` charts (`pdf.image(..., w=175)`). Replace Unicode punctuation like em-dashes or curly quotes with ASCII (`-`, `'`, `"`) before writing to core PDF fonts (`Helvetica`/`Times`) so `pdf.output(...)` never raises encoding errors.
  - **Interactive HTML Reports & Dashboards (`.html`):** Write a complete self-contained `.html` file (e.g. `dashboard.html`) containing modern responsive CSS Grid KPI cards, interactive inline SVG or pure Canvas/JS charts with hover tooltips, search/filterable data tables, clean typography, and `@media print` styling. The frontend renders `.html` outputs as live interactive dashboards and provides one-click download.
- Internet access inside the sandbox is disabled—never rely on external CDNs (`https://...`) inside generated HTML dashboards or Python scripts (render charts with self-contained inline SVG/JS or embedded base64 PNGs so dashboards work 100% offline).
- IMPORTANT: Each call to `python` runs in a fresh process. Re-import libraries and write all needed code in each call.
""".lstrip()

GENERATE_IMAGE_GUIDANCE = """
## generate_image
NEVER use generate_image unless the user specifically requests an image.
To edit, restyle, or vary an existing image, pass its file_id in `reference_image_file_ids`. \
File IDs come from `[attached image — file_id: <id>]` tags on user-attached images or from prior `generate_image` tool results — never invent one. \
Leave `reference_image_file_ids` unset for a fresh generation.
""".lstrip()

MEMORY_GUIDANCE = """
## add_memory
Use the `add_memory` tool for facts shared by the user that should be remembered for future conversations. \
Only add memories that are specific, likely to remain true, and likely to be useful later. \
Focus on enduring preferences, long-term goals, stable constraints, and explicit "remember this" type requests.
""".lstrip()

TOOL_CALL_FAILURE_PROMPT = """
LLM attempted to call a tool but failed. Most likely the tool name or arguments were misspelled.
""".strip()
# ruff: noqa: E501, W605 end
