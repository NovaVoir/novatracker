from telegram import Update
from telegram.ext import Updater, CommandHandler, MessageHandler, Filters, CallbackContext
from PIL import Image
import ffmpeg
import io
import os

TOKEN = '7366720300:AAF_LjNwhMgr3V0m44yqpJQhV2bzLkUUjSo'

def start(update: Update, context: CallbackContext) -> None:
    update.message.reply_text('Send me an image or video, and I will spoof its metadata.')

def handle_media(update: Update, context: CallbackContext) -> None:
    file = update.message.document.get_file()
    file.download('media_file')

    if update.message.photo:
        spoof_image('media_file')
        update.message.reply_photo(photo=open('modified_media_file', 'rb'))
    elif update.message.video:
        spoof_video('media_file')
        update.message.reply_video(video=open('modified_media_file', 'rb'))

    os.remove('media_file')
    os.remove('modified_media_file')

def spoof_image(image_path: str) -> None:
    with Image.open(image_path) as img:
        img.save('modified_media_file', format='JPEG')

def spoof_video(video_path: str) -> None:
    input_file = video_path
    output_file = 'modified_media_file'
    ffmpeg.input(input_file).output(output_file).run()

def main() -> None:
    updater = Updater(TOKEN, use_context=True)
    dp = updater.dispatcher

    dp.add_handler(CommandHandler('start', start))
    dp.add_handler(MessageHandler(Filters.photo | Filters.video, handle_media))

    updater.start_polling()
    updater.idle()

if __name__ == '__main__':
    main()
