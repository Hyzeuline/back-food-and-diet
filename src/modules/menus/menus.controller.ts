import { Controller, Get, HttpCode, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtGuard } from 'src/guards/jwt.guard';
import { MenusService } from './menus.service';

interface RequestWithUser extends Request {
  user: { id: number; email: string; username: string };
}

@Controller('menus')
export class MenusController {
  constructor(private readonly menusService: MenusService) {}

  @Get('generate')
  @UseGuards(JwtGuard)
  @HttpCode(200)
  generateMenu(@Req() req: RequestWithUser) {
    return this.menusService.generateMenu(req.user.id);
  }
}
