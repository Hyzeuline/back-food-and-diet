import { Controller, Get, Header } from '@nestjs/common';

const ANDROID_PACKAGE = 'com.hyzeuline.foodanddiet';
const ANDROID_SHA256 =
  '26:2D:73:02:80:19:60:26:05:AE:B7:68:4E:FC:77:8E:8F:CE:80:41:B6:5F:9D:08:35:F3:A8:AF:53:69:1E:7D';

@Controller()
export class AppController {
  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get('.well-known/assetlinks.json')
  @Header('Content-Type', 'application/json')
  assetLinks() {
    return [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: ANDROID_PACKAGE,
          sha256_cert_fingerprints: [ANDROID_SHA256],
        },
      },
    ];
  }
}
