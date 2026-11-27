# Emmanuel Bolos — Creative Portfolio

This public edition contains the site's design, project catalog, photographs, thumbnails and artwork. It runs on a static web host. The private ChatGPT project manager is omitted. Edit projects.json to update the catalog.

## Preview

Extract the ZIP, open a terminal in the folder containing index.html, and run `python -m http.server 8000`. Visit http://localhost:8000. Opening index.html directly from disk may prevent the browser from loading the catalog.

## Publish on GitHub Pages

Place the extracted site files in a public GitHub repository. Keep index.html at its root. In Settings → Pages, select “Deploy from a branch”, choose the branch containing these files, select “/ (root)”, and save. GitHub displays the public address when deployment finishes.

## Video hosting

The 174 video projects reference 206 original-host streams, including alternate cuts. The four YouTube projects use their existing YouTube embeds. Keep the original site available while migrating. Some browsers block cross-site streaming if the media server does not enable CORS.

To back up the original-host streams, run `python backup_videos.py PATH_TO_BACKUP` on a computer with Python 3, curl, and ample free space. The script downloads the playlists and segments, resumes completed files and creates a replacement projects.json in the backup directory. Keep this backup outside the GitHub repository. For local playback, combine the backup's media directory with the site's media directory and use the replacement catalog. For independent public playback, upload the backup's media directory to a media host you control, retaining the folder structure. Supply its public base URL as the optional second argument to the same script to generate a catalog pointing to that host. Configure the media host to allow cross-origin reads from your portfolio domain and serve .m3u8 as application/vnd.apple.mpegurl and .ts as video/mp2t. Test playback before removing the original.

The backup tool supports the relative MPEG-TS segment playlists used by this portfolio. It stops if it encounters an unexpected playlist format or a failed download.
