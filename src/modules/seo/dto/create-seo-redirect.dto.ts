import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateSeoRedirectDto {
  @ApiProperty({ example: '/old-rice-catalog' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  fromPath: string;

  @ApiProperty({ example: '/sector/khaddo' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  toUrl: string;

  @ApiPropertyOptional({ enum: [301, 302, 307, 308], default: 301 })
  @IsOptional()
  @IsIn([301, 302, 307, 308])
  statusCode?: 301 | 302 | 307 | 308;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: 'Migrated old sector landing URL' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}
