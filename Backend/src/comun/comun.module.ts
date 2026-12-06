import { Global, Module } from "@nestjs/common";
import { ComunService } from "./comun.service";

@Global()
@Module({ providers: [ComunService], exports: [ComunService] })
export class ComunModule {}
