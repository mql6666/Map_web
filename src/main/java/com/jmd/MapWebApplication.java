package com.jmd;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.ComponentScan;

@SpringBootApplication
@ComponentScan(basePackages = "com.jmd")
public class MapWebApplication {

	public static void main(String[] args) {
		SpringApplication.run(MapWebApplication.class, args);
	}
}