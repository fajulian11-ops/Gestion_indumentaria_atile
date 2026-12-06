import { Global, Module } from "@nestjs/common";
import { LotesService } from "./lotes.service";
import { LotesController } from "./lotes.controller";

@Global()
@Module({ providers: [LotesService], controllers: [LotesController], exports: [LotesService] })
export class LotesModule {}
